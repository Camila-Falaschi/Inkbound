import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { LANGUAGES, type BookStats, type Language } from '../../shared/book'
import type { ItemKind, StructureNode, TrashSummary } from '../../shared/manuscript'
import { docWordCount, isRichTextDoc, type RichTextDoc } from '../../shared/rich-text'
import { touchBook } from '../repositories/book-repo'
import {
  activeChildren,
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
  upsertBody,
  upsertTitle,
  type ItemRow
} from '../repositories/manuscript-repo'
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
    const wordCount = docWordCount(doc)
    upsertBody(db, sceneId, language, JSON.stringify(doc), wordCount, now)
    touchBook(db, now)
    return wordCount
  })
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
  const counts = subtreeKindCounts(db, id)
  const total = (kind: ItemKind) => counts.find((row) => row.kind === kind)?.total ?? 0

  const order = (language: Language) => {
    const index = bookLanguages.indexOf(language)
    return index === -1 ? bookLanguages.length : index
  }
  const wordsByLanguage = subtreeWords(db, id)
    .filter((row): row is { language: Language; words: number } =>
      (LANGUAGES as readonly string[]).includes(row.language)
    )
    .sort((a, b) => order(a.language) - order(b.language))

  return { chapters: total('chapter'), scenes: total('scene'), wordsByLanguage }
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
