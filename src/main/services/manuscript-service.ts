import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { LANGUAGES, type BookStats, type Language } from '../../shared/book'
import type { ItemKind, SceneHistory, StructureNode, TrashEntry, TrashSummary } from '../../shared/manuscript'
import { docPlainText, docWordCount, isRichTextDoc, type RichTextDoc } from '../../shared/rich-text'
import { touchBook } from '../repositories/book-repo'
import {
  activeChildren,
  childrenInState,
  countActive,
  getItem,
  getText,
  insertItem,
  markSubtreeDeleted,
  nextPosition,
  restoreSubtree,
  sceneWords,
  setPlace,
  structureRows,
  subtreeKindCounts,
  subtreeWords,
  trashRoots,
  upsertBody,
  upsertTitle,
  type ItemRow
} from '../repositories/manuscript-repo'
import { getVersion, insertVersion, latestVersion, listVersions, type VersionRow } from '../repositories/version-repo'
import { transaction } from '../storage/database'

// Regras da estrutura do livro (a árvore ESTRUTURA da sidebar).
// Toda função recebe um livro já aberto (db) e faz suas mudanças numa transação:
// ou tudo é gravado, ou nada.
//
// Quem pode ficar dentro de quem:
//   raiz     → partes e capítulos (partes são opcionais)
//   parte    → capítulos
//   capítulo → cenas
//   cena     → nada (o texto mora nas cenas)

/** Erro de regra: um pedido que a estrutura não permite (ex.: cena fora de capítulo). */
export class StructureError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StructureError'
  }
}

export function canContain(parent: ItemKind | null, child: ItemKind): boolean {
  if (parent === null) return child === 'part' || child === 'chapter'
  if (parent === 'part') return child === 'chapter'
  if (parent === 'chapter') return child === 'scene'
  return false
}

// ---------------------------------------------------------------------------
// Ler
// ---------------------------------------------------------------------------

/** A árvore completa (sem os itens na lixeira), com títulos e palavras de um idioma. */
export function getStructure(db: DatabaseSync, language: Language): StructureNode[] {
  const rows = structureRows(db, language)

  // Agrupa os filhos por pai. As linhas já vêm na ordem certa (por posição).
  const childrenOf = new Map<string | null, typeof rows>()
  for (const row of rows) {
    const siblings = childrenOf.get(row.parent_id) ?? []
    siblings.push(row)
    childrenOf.set(row.parent_id, siblings)
  }

  // Capítulos são numerados no livro todo, na ordem de leitura (1, 2, 3...).
  let chapterNumber = 0
  let partNumber = 0

  function build(parentId: string | null): StructureNode[] {
    let sceneNumber = 0
    return (childrenOf.get(parentId) ?? []).map((row) => {
      const number =
        row.kind === 'part' ? ++partNumber : row.kind === 'chapter' ? ++chapterNumber : ++sceneNumber
      const children = build(row.id)
      // Cena: as próprias palavras. Capítulo e parte: a soma do que está dentro.
      const wordCount =
        row.kind === 'scene' ? row.word_count : children.reduce((sum, child) => sum + child.wordCount, 0)
      return { id: row.id, kind: row.kind, title: row.title, number, wordCount, children }
    })
  }

  return build(null)
}

/**
 * Números do livro para a Visão geral.
 * "words" usa o primeiro idioma do livro: somar as duas versões contaria o livro duas vezes.
 */
export function getManuscriptStats(db: DatabaseSync, languages: Language[]): BookStats {
  const wordsByLanguage = languages.map((language) => ({ language, words: sceneWords(db, language) }))
  return {
    words: wordsByLanguage[0]?.words ?? 0,
    chapters: countActive(db, 'chapter'),
    wordsByLanguage
  }
}

// ---------------------------------------------------------------------------
// Criar
// ---------------------------------------------------------------------------

/** Nova parte, no fim do livro. */
export function addPart(db: DatabaseSync, now = new Date()): string {
  return transaction(db, () => createItem(db, null, 'part', now))
}

/**
 * Novo capítulo no fim da raiz ou de uma parte. Já nasce com a primeira cena,
 * porque o texto mora nas cenas: assim dá para começar a escrever na hora.
 */
export function addChapter(db: DatabaseSync, partId: string | null, now = new Date()): { chapterId: string; sceneId: string } {
  return transaction(db, () => {
    const chapterId = createItem(db, partId, 'chapter', now)
    const sceneId = createItem(db, chapterId, 'scene', now)
    return { chapterId, sceneId }
  })
}

/** Nova cena, no fim de um capítulo. */
export function addScene(db: DatabaseSync, chapterId: string, now = new Date()): string {
  return transaction(db, () => createItem(db, chapterId, 'scene', now))
}

function createItem(db: DatabaseSync, parentId: string | null, kind: ItemKind, now: Date): string {
  const parent = parentId === null ? null : activeItem(db, parentId)
  if (!canContain(parent?.kind ?? null, kind)) {
    throw new StructureError(`Não é possível colocar ${KIND_NAMES[kind]} dentro de ${placeName(parent)}.`)
  }
  const id = randomUUID()
  insertItem(db, { id, parentId, kind, position: nextPosition(db, parentId) }, now)
  return id
}

// ---------------------------------------------------------------------------
// Mudar
// ---------------------------------------------------------------------------

/** Título num idioma. O outro idioma não muda: as versões são independentes. */
export function renameItem(db: DatabaseSync, id: string, language: Language, title: string, now = new Date()): void {
  transaction(db, () => {
    activeItem(db, id)
    upsertTitle(db, id, language, title.trim(), now)
  })
}

/** Sobe ou desce um lugar entre os irmãos. Devolve false se já estava na ponta. */
export function moveItem(db: DatabaseSync, id: string, direction: 'up' | 'down', now = new Date()): boolean {
  return transaction(db, () => {
    const item = activeItem(db, id)
    const siblings = activeChildren(db, item.parent_id)
    const index = siblings.findIndex((sibling) => sibling.id === id)
    const neighbor = siblings[direction === 'up' ? index - 1 : index + 1]
    if (!neighbor) return false

    // Troca as posições dos dois.
    setPlace(db, item.id, item.parent_id, neighbor.position, now)
    setPlace(db, neighbor.id, neighbor.parent_id, item.position, now)
    return true
  })
}

/**
 * Muda o item de lugar na árvore (ex.: um capítulo para dentro de uma parte,
 * uma cena para outro capítulo). Ele entra no fim do novo lugar.
 */
export function moveItemTo(db: DatabaseSync, id: string, newParentId: string | null, now = new Date()): void {
  transaction(db, () => {
    const item = activeItem(db, id)
    const newParent = newParentId === null ? null : activeItem(db, newParentId)
    if (!canContain(newParent?.kind ?? null, item.kind)) {
      throw new StructureError(`Não é possível colocar ${KIND_NAMES[item.kind]} dentro de ${placeName(newParent)}.`)
    }
    if (item.parent_id === newParentId) return
    setPlace(db, item.id, newParentId, nextPosition(db, newParentId), now)
  })
}

// ---------------------------------------------------------------------------
// Texto das cenas
// ---------------------------------------------------------------------------

/** O texto de uma cena num idioma. Cena ainda sem texto: doc null e 0 palavras. */
export function getSceneText(
  db: DatabaseSync,
  sceneId: string,
  language: Language
): { doc: RichTextDoc | null; wordCount: number } {
  sceneItem(db, sceneId)
  const row = getText(db, sceneId, language)
  if (!row || row.body === null) return { doc: null, wordCount: 0 }

  // Um texto que não dá para ler NUNCA vira página em branco: se virasse,
  // salvar por cima apagaria o que estava lá. A tela mostra o erro em vez do editor.
  let doc: unknown
  try {
    doc = JSON.parse(row.body)
  } catch {
    doc = null
  }
  if (!isRichTextDoc(doc)) throw new StructureError('O texto desta cena está danificado e não pôde ser lido.')
  return { doc, wordCount: row.word_count }
}

/**
 * Grava o texto de uma cena num idioma. As palavras são contadas aqui, a partir
 * do próprio texto gravado (não se confia num número vindo da tela). Devolve as palavras.
 */
export function saveSceneText(
  db: DatabaseSync,
  sceneId: string,
  language: Language,
  doc: RichTextDoc,
  now = new Date()
): number {
  return transaction(db, () => {
    sceneItem(db, sceneId)
    autoVersionBeforeSave(db, sceneId, language, now)
    const wordCount = docWordCount(doc)
    upsertBody(db, sceneId, language, JSON.stringify(doc), wordCount, now)
    touchBook(db, now)
    return wordCount
  })
}

// ---------------------------------------------------------------------------
// Histórico de versões
// ---------------------------------------------------------------------------

/** De quanto em quanto tempo de escrita uma versão é guardada sozinha. */
export const AUTO_VERSION_EVERY_MS = 60 * 60 * 1000

/**
 * Chamada ao salvar um texto, ANTES de gravar o novo. Se a última versão tem mais
 * de 1 hora (ou não há nenhuma), guarda o texto como está gravado agora: assim o
 * começo de cada sessão de escrita fica guardado, e depois uma versão por hora.
 * Não guarda texto vazio nem um texto igual à última versão.
 */
function autoVersionBeforeSave(db: DatabaseSync, sceneId: string, language: Language, now: Date): void {
  const current = getText(db, sceneId, language)
  if (!current?.body || current.word_count === 0) return
  const latest = latestVersion(db, sceneId, language)
  if (latest && now.getTime() - Date.parse(latest.created_at) < AUTO_VERSION_EVERY_MS) return
  if (latest?.body === current.body) return
  insertVersion(db, {
    itemId: sceneId,
    language,
    body: current.body,
    wordCount: current.word_count,
    name: '',
    reason: 'auto',
    createdAt: now.toISOString()
  })
}

/** O histórico de um texto: como está agora e as versões guardadas, a mais recente primeiro. */
export function getSceneHistory(db: DatabaseSync, sceneId: string, language: Language): SceneHistory {
  sceneItem(db, sceneId)
  const text = getText(db, sceneId, language)
  return {
    current: text?.body ? { wordCount: text.word_count, updatedAt: text.updated_at } : null,
    versions: listVersions(db, sceneId, language).map((row) => ({
      id: row.id,
      name: row.name,
      reason: row.reason,
      createdAt: row.created_at,
      wordCount: row.word_count
    }))
  }
}

/** O texto de uma versão guardada. A versão precisa ser deste texto (cena e idioma). */
export function getSceneVersion(db: DatabaseSync, sceneId: string, language: Language, versionId: number): RichTextDoc {
  const version = versionOf(db, sceneId, language, versionId)
  let doc: unknown
  try {
    doc = JSON.parse(version.body)
  } catch {
    doc = null
  }
  if (!isRichTextDoc(doc)) throw new StructureError('Esta versão está danificada e não pôde ser lida.')
  return doc
}

const MAX_VERSION_NAME = 80

/** Guarda o texto atual como uma versão com nome (ex.: "Antes da revisão"). Devolve o id da versão. */
export function nameCurrentVersion(
  db: DatabaseSync,
  sceneId: string,
  language: Language,
  name: string,
  now = new Date()
): number {
  const trimmed = name.trim()
  if (!trimmed) throw new StructureError('Dê um nome à versão.')
  if (trimmed.length > MAX_VERSION_NAME) {
    throw new StructureError(`O nome da versão pode ter até ${MAX_VERSION_NAME} caracteres.`)
  }
  return transaction(db, () => {
    sceneItem(db, sceneId)
    const current = getText(db, sceneId, language)
    if (!current?.body) throw new StructureError('Este texto ainda está vazio: não há o que guardar.')
    return insertVersion(db, {
      itemId: sceneId,
      language,
      body: current.body,
      wordCount: current.word_count,
      name: trimmed,
      reason: 'named',
      createdAt: now.toISOString()
    })
  })
}

/**
 * Volta o texto para uma versão guardada. Antes, o texto atual vira a versão
 * "Antes de restaurar": restaurar nunca perde nada.
 */
export function restoreSceneVersion(
  db: DatabaseSync,
  sceneId: string,
  language: Language,
  versionId: number,
  now = new Date()
): void {
  transaction(db, () => {
    const version = versionOf(db, sceneId, language, versionId)
    const current = getText(db, sceneId, language)
    if (current?.body === version.body) return // já está igual: nada a fazer
    if (current?.body) {
      insertVersion(db, {
        itemId: sceneId,
        language,
        body: current.body,
        wordCount: current.word_count,
        name: '',
        reason: 'before-restore',
        createdAt: now.toISOString()
      })
    }
    upsertBody(db, sceneId, language, version.body, version.word_count, now)
    touchBook(db, now)
  })
}

// Uma versão que existe e é deste texto (cena e idioma); senão, erro.
function versionOf(db: DatabaseSync, sceneId: string, language: Language, versionId: number): VersionRow {
  sceneItem(db, sceneId)
  const version = getVersion(db, versionId)
  if (!version || version.item_id !== sceneId || version.language !== language) {
    throw new StructureError('Versão não encontrada.')
  }
  return version
}

// ---------------------------------------------------------------------------
// Lixeira
// ---------------------------------------------------------------------------

/**
 * O que iria para a lixeira junto com o item: capítulos, cenas e palavras por idioma.
 * Os idiomas do livro vêm primeiro, na ordem dele; um idioma que saiu do livro
 * (o texto dele continua guardado) aparece depois.
 */
export function getTrashSummary(db: DatabaseSync, id: string, bookLanguages: Language[]): TrashSummary {
  activeItem(db, id)
  return summarize(db, id, null, bookLanguages)
}

// Conta o que está no item e dentro dele: os ativos (deletedAt null) ou os
// excluídos naquela exclusão (deletedAt = a data dela).
function summarize(db: DatabaseSync, id: string, deletedAt: string | null, bookLanguages: Language[]): TrashSummary {
  const counts = subtreeKindCounts(db, id, deletedAt)
  const total = (kind: ItemKind) => counts.find((row) => row.kind === kind)?.total ?? 0

  const order = (language: Language) => {
    const index = bookLanguages.indexOf(language)
    return index === -1 ? bookLanguages.length : index
  }
  const wordsByLanguage = subtreeWords(db, id, deletedAt)
    .filter((row): row is { language: Language; words: number } =>
      (LANGUAGES as readonly string[]).includes(row.language)
    )
    .sort((a, b) => order(a.language) - order(b.language))

  return { chapters: total('chapter'), scenes: total('scene'), wordsByLanguage }
}

/**
 * A lixeira do livro: uma entrada por exclusão que dá para restaurar, da mais
 * recente para a mais antiga (ver trashRoots), com título e primeiras palavras
 * num idioma e o que veio junto em cada exclusão.
 */
export function listTrash(db: DatabaseSync, language: Language, bookLanguages: Language[]): TrashEntry[] {
  return trashRoots(db).map((row) => ({
    id: row.id,
    kind: row.kind,
    title: getText(db, row.id, language)?.title ?? '',
    parentId: row.parent_id,
    deletedAt: row.deleted_at,
    summary: summarize(db, row.id, row.deleted_at, bookLanguages),
    snippet: firstWords(db, row.id, row.deleted_at, language)
  }))
}

const SNIPPET_LENGTH = 160

// As primeiras palavras do primeiro texto, na ordem de leitura, dentro desta exclusão.
function firstWords(db: DatabaseSync, id: string, deletedAt: string, language: Language): string {
  const item = getItem(db, id)
  if (!item) return ''
  if (item.kind === 'scene') {
    const body = getText(db, id, language)?.body
    if (!body) return ''
    let doc: unknown
    try {
      doc = JSON.parse(body)
    } catch {
      return '' // texto ilegível: a entrada aparece sem as primeiras palavras
    }
    return isRichTextDoc(doc) ? shorten(docPlainText(doc)) : ''
  }
  for (const child of childrenInState(db, id, deletedAt)) {
    const words = firstWords(db, child.id, deletedAt, language)
    if (words) return words
  }
  return ''
}

// Uma linha só, cortada num espaço perto de 160 caracteres, com "…" no fim.
function shorten(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= SNIPPET_LENGTH) return flat
  const cut = flat.slice(0, SNIPPET_LENGTH)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > SNIPPET_LENGTH / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`
}

/**
 * Manda o item (e tudo dentro dele) para a lixeira. Nada é apagado do banco.
 * Devolve a marca de data usada, que o Desfazer precisa.
 */
export function trashItem(db: DatabaseSync, id: string, now = new Date()): string {
  return transaction(db, () => {
    const item = activeItem(db, id)
    // Cenas são opcionais, mas o texto do capítulo mora nelas: a última não sai sozinha.
    if (item.kind === 'scene' && activeChildren(db, item.parent_id).length === 1) {
      throw new StructureError('Um capítulo precisa ter pelo menos uma cena. Para tirar o texto, exclua o capítulo.')
    }
    const deletedAt = now.toISOString()
    markSubtreeDeleted(db, id, deletedAt)
    return deletedAt
  })
}

/** Desfaz uma exclusão: o item volta para o mesmo lugar, com o que estava dentro. */
export function restoreItem(db: DatabaseSync, id: string, deletedAt: string, now = new Date()): void {
  transaction(db, () => {
    const item = getItem(db, id)
    if (!item || item.deleted_at !== deletedAt) throw new StructureError('Este item não está na lixeira.')
    restoreSubtree(db, id, deletedAt, now)
  })
}

// ---------------------------------------------------------------------------
// Auxiliares
// ---------------------------------------------------------------------------

const KIND_NAMES: Record<ItemKind, string> = { part: 'uma parte', chapter: 'um capítulo', scene: 'uma cena' }

function placeName(parent: ItemRow | null): string {
  if (parent === null) return 'a raiz do livro'
  return KIND_NAMES[parent.kind]
}

// Uma cena que existe. Pode estar na lixeira: se a pessoa exclui a cena que está
// escrevendo, o texto ainda é salvo ao sair dela, e volta junto com o Desfazer.
function sceneItem(db: DatabaseSync, id: string): ItemRow {
  const item = getItem(db, id)
  if (!item || item.kind !== 'scene') throw new StructureError('Cena não encontrada no livro.')
  return item
}

// Um item que existe e não está na lixeira; senão, erro.
function activeItem(db: DatabaseSync, id: string): ItemRow {
  const item = getItem(db, id)
  if (!item || item.deleted_at !== null) throw new StructureError('Item não encontrado na estrutura do livro.')
  return item
}
