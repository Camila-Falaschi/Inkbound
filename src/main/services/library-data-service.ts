import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import { DEFAULT_COVER_COLOR, LANGUAGES } from '../../shared/book'
import {
  cleanMoodList,
  FRAGMENT_KINDS,
  MAX_MOOD_LENGTH,
  MAX_PULL,
  SEED_SIZES,
  type Fragment,
  type FragmentInput,
  type LibraryCounts,
  type MoodCount,
  type Seed,
  type SeedInput,
  type SeedStory,
  type WritingDay
} from '../../shared/library-data'
import { docWordCount, isRichTextDoc, type RichTextDoc } from '../../shared/rich-text'
import {
  activeFragmentIds,
  countFragments,
  countSeedsOnBoard,
  getFragment,
  getSeed,
  insertFragment,
  insertSeed,
  insertWritingDay,
  listFragments,
  listSeedsOnBoard,
  markFragmentDeleted,
  markSeedDeleted,
  markSeedPromoted,
  moodCounts,
  moodId,
  moodUses,
  seedOnBoard,
  setFragmentMoods,
  setSeedFragments,
  setSeedMoods,
  undeleteFragment,
  undeleteSeed,
  updateFragment,
  updateSeed,
  writingDaysFrom
} from '../repositories/library-data-repo'
import {
  getSeedStoryRow,
  insertSeedStory,
  latestSeedStoryBodySavedAt,
  setSeedStoryBook,
  updateSeedStoryDetails,
  updateSeedStoryText,
  type SeedStoryRow
} from '../repositories/seed-story-repo'
import { transaction } from '../storage/database'
import { libraryFilePath, openLibraryFile } from '../storage/library-file'
import { createSafetyCopy, listSafetyCopies, needsSafetyCopy, restoreLatestSafetyCopy } from '../storage/safety-copy'
import { saveBrainstorm } from './brainstorm-service'
import { localDateKey } from './fragment-of-the-day'
import { createBook, withBook } from './library-service'
import { brainstormFromSeed, promotedBookTitle } from './seed-promotion'

// Regras do banco da biblioteca (Stories Board e Commonplace): o que não pertence
// a nenhum livro. Cada função abre o banco, faz o que precisa e fecha.

/** Erro de regra: um pedido que o banco da biblioteca não aceita (ex.: fragmento vazio). */
export class LibraryDataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LibraryDataError'
  }
}

/**
 * Abre o banco da biblioteca (criando na primeira vez) e devolve as contagens da sidebar.
 * Com "safetyCopy", faz antes uma cópia de segurança, se o banco mudou desde a última
 * (o app pede isso uma vez por sessão, como na abertura de um livro).
 */
export function getLibraryData(libraryDir: string, options: { safetyCopy?: boolean } = {}): LibraryCounts {
  const filePath = libraryFilePath(libraryDir)
  // Um banco que acabou de nascer (vazio) não precisa de cópia: não há o que proteger.
  const existed = existsSync(filePath)
  const db = openLibraryFile(libraryDir)
  try {
    if (options.safetyCopy && existed && needsSafetyCopy(filePath)) createSafetyCopy(db, filePath, 'abertura')
    return {
      fragments: countFragments(db),
      seeds: countSeedsOnBoard(db),
      moods: moodsInUse(db),
      moodSuggestions: moodSuggestions(db)
    }
  } finally {
    db.close()
  }
}

/** Data da cópia de segurança mais recente do banco da biblioteca (ISO), ou null. */
export function latestLibraryCopyAt(libraryDir: string): string | null {
  return listSafetyCopies(libraryFilePath(libraryDir))[0]?.createdAt.toISOString() ?? null
}

/**
 * Troca o banco da biblioteca pela cópia de segurança íntegra mais recente.
 * O arquivo danificado fica guardado em .seguranca. Devolve a data da cópia usada.
 */
export function restoreLibraryData(libraryDir: string): string {
  return restoreLatestSafetyCopy(libraryFilePath(libraryDir)).createdAt.toISOString()
}

// ---------------------------------------------------------------------------
// Commonplace: fragmentos
// ---------------------------------------------------------------------------

/** Os fragmentos do mural (fora da lixeira), os mais novos primeiro. */
export function listCommonplace(libraryDir: string): Fragment[] {
  return withLibrary(libraryDir, (db) => listFragments(db))
}

/** Cria um fragmento e devolve como ficou gravado. Os dados vêm da tela: são conferidos aqui. */
export function addFragment(libraryDir: string, input: unknown, now = new Date()): Fragment {
  const fragment = { id: randomUUID(), ...asFragmentInput(input) }
  return withLibrary(libraryDir, (db) => {
    // Transação: o fragmento e os humores dele são gravados juntos, ou nada é.
    transaction(db, () => {
      insertFragment(db, fragment, now)
      saveMoods(db, fragment.id, fragment.moods, now)
    })
    return readBack(db, fragment.id)
  })
}

/** Muda um fragmento (texto, tipo, fonte, significado, humores) e devolve como ficou gravado. */
export function editFragment(libraryDir: string, id: unknown, input: unknown, now = new Date()): Fragment {
  const fragment = { id: asId(id, 'fragmento'), ...asFragmentInput(input) }
  return withLibrary(libraryDir, (db) => {
    transaction(db, () => {
      if (!updateFragment(db, fragment, now)) throw new LibraryDataError(NOT_FOUND)
      saveMoods(db, fragment.id, fragment.moods, now)
    })
    return readBack(db, fragment.id)
  })
}

/** Põe um fragmento na lixeira. Devolve a data da exclusão, que o Desfazer usa. */
export function trashFragment(libraryDir: string, id: unknown, now = new Date()): string {
  const fragmentId = asId(id, 'fragmento')
  const deletedAt = now.toISOString()
  withLibrary(libraryDir, (db) => {
    if (!markFragmentDeleted(db, fragmentId, deletedAt)) throw new LibraryDataError(NOT_FOUND)
  })
  return deletedAt
}

/**
 * Desfaz uma exclusão: tira o fragmento da lixeira, se a data for a daquela exclusão.
 * Ele volta ao mesmo lugar no mural (a ordem é pela data de criação).
 */
export function restoreFragment(libraryDir: string, id: unknown, deletedAt: unknown, now = new Date()): void {
  const fragmentId = asId(id, 'fragmento')
  if (typeof deletedAt !== 'string') throw new LibraryDataError('Pedido inválido: exclusão sem data.')
  withLibrary(libraryDir, (db) => {
    if (!undeleteFragment(db, fragmentId, deletedAt, now)) {
      throw new LibraryDataError('Este fragmento não está mais na lixeira.')
    }
  })
}

const NOT_FOUND = 'Fragmento não encontrado no Commonplace (talvez já tenha sido excluído).'

// Liga o fragmento aos humores da lista (que já vem arrumada), criando os que ainda não existem.
function saveMoods(db: DatabaseSync, fragmentId: string, moods: readonly string[], now: Date): void {
  setFragmentMoods(db, fragmentId, moods.map((name) => moodId(db, name, now)))
}

// Sugestões do campo de humor: os humores de fragmentos e de seeds do quadro, os mais
// usados primeiro (empate em ordem alfabética do português).
function moodSuggestions(db: DatabaseSync): string[] {
  return moodUses(db)
    .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, 'pt-BR'))
    .map((mood) => mood.name)
}

// Humores em uso, os mais usados primeiro; empate em ordem alfabética do português
// (o ORDER BY do SQLite poria "ânimo" depois de "zelo").
function moodsInUse(db: DatabaseSync): MoodCount[] {
  return moodCounts(db).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'))
}

// Lê de volta o que acabou de ser gravado: a tela recebe exatamente o que está no banco.
function readBack(db: DatabaseSync, id: string): Fragment {
  const saved = getFragment(db, id)
  if (!saved) throw new Error('O fragmento foi gravado, mas não pôde ser lido de volta.')
  return saved
}

// Um identificador (de fragmento ou de seed) precisa ser um texto não vazio.
function asId(value: unknown, what: 'fragmento' | 'quest'): string {
  if (typeof value !== 'string' || value === '') {
    throw new LibraryDataError(`Pedido inválido: ${what} sem identificador.`)
  }
  return value
}

// Confere o que veio da tela e arruma: corta os espaços das pontas (as quebras de
// linha do meio ficam: um diálogo pode ter duas falas) e guarda a fonte só na
// citação e o significado só na palavra.
function asFragmentInput(input: unknown): FragmentInput {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const kind = FRAGMENT_KINDS.find((candidate) => candidate === raw['kind'])
  if (!kind) throw new LibraryDataError('Pedido inválido: tipo de fragmento desconhecido.')
  const text = asTrimmedString(raw['text'])
  if (text === '') throw new LibraryDataError('Escreva alguma coisa antes de guardar.')
  return {
    kind,
    text,
    source: kind === 'quote' ? asTrimmedString(raw['source']) : '',
    meaning: kind === 'word' ? asTrimmedString(raw['meaning']) : '',
    moods: asMoodList(raw['moods'])
  }
}

// Os humores: cada nome arrumado (minúsculas, um espaço só), sem vazios nem repetidos.
// A tela já não deixa passar de MAX_MOOD_LENGTH; aqui é a garantia.
function asMoodList(value: unknown): string[] {
  const names = Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
  const moods = cleanMoodList(names)
  const tooLong = moods.find((mood) => mood.length > MAX_MOOD_LENGTH)
  if (tooLong) {
    throw new LibraryDataError(`O humor “${tooLong}” é longo demais: use até ${MAX_MOOD_LENGTH} letras.`)
  }
  return moods
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

// ---------------------------------------------------------------------------
// Stories Board: o quadro de quests
// ---------------------------------------------------------------------------

/** As seeds do quadro: as que mais puxam primeiro; no mesmo pull, as mais novas primeiro. */
export function listSeedBoard(libraryDir: string): Seed[] {
  return withLibrary(libraryDir, (db) => listSeedsOnBoard(db))
}

/** Prega uma seed nova no quadro e devolve como ficou gravada. Os dados vêm da tela: são conferidos aqui. */
export function addSeed(libraryDir: string, input: unknown, now = new Date()): Seed {
  const seed = { id: randomUUID(), ...asSeedInput(input) }
  return withLibrary(libraryDir, (db) => {
    // Transação: a seed, os humores e os fragmentos anexados são gravados juntos, ou nada é.
    transaction(db, () => {
      insertSeed(db, seed, now)
      saveSeedLinks(db, seed, now)
    })
    return readBackSeed(db, seed.id)
  })
}

/** Muda uma seed do quadro (ideia, título, tamanho, pull, humores, fragmentos) e devolve como ficou gravada. */
export function editSeed(libraryDir: string, id: unknown, input: unknown, now = new Date()): Seed {
  const seed = { id: asId(id, 'quest'), ...asSeedInput(input) }
  return withLibrary(libraryDir, (db) => {
    transaction(db, () => {
      if (!updateSeed(db, seed, now)) throw new LibraryDataError(SEED_NOT_FOUND)
      saveSeedLinks(db, seed, now)
    })
    return readBackSeed(db, seed.id)
  })
}

/** Tira uma seed do quadro (lixeira). Devolve a data da exclusão, que o Desfazer usa. */
export function trashSeed(libraryDir: string, id: unknown, now = new Date()): string {
  const seedId = asId(id, 'quest')
  const deletedAt = now.toISOString()
  withLibrary(libraryDir, (db) => {
    if (!markSeedDeleted(db, seedId, deletedAt)) throw new LibraryDataError(SEED_NOT_FOUND)
  })
  return deletedAt
}

/** Desfaz uma exclusão: a seed volta ao quadro, se a data for a daquela exclusão. */
export function restoreSeed(libraryDir: string, id: unknown, deletedAt: unknown, now = new Date()): void {
  const seedId = asId(id, 'quest')
  if (typeof deletedAt !== 'string') throw new LibraryDataError('Pedido inválido: exclusão sem data.')
  withLibrary(libraryDir, (db) => {
    if (!undeleteSeed(db, seedId, deletedAt, now)) {
      throw new LibraryDataError('Esta quest não está mais na lixeira.')
    }
  })
}

const SEED_NOT_FOUND = 'Quest não encontrada no quadro (talvez já tenha sido excluída).'

// Liga a seed aos humores (criando os novos) e aos fragmentos anexados. Um fragmento
// que não existe mais (ou foi para a lixeira enquanto o formulário estava aberto) é recusado.
function saveSeedLinks(db: DatabaseSync, seed: SeedInput & { id: string }, now: Date): void {
  setSeedMoods(db, seed.id, seed.moods.map((name) => moodId(db, name, now)))
  const found = activeFragmentIds(db, seed.fragmentIds)
  if (found.size !== seed.fragmentIds.length) {
    throw new LibraryDataError('Um dos fragmentos anexados não está mais no Commonplace.')
  }
  setSeedFragments(db, seed.id, seed.fragmentIds)
}

function readBackSeed(db: DatabaseSync, id: string): Seed {
  const saved = getSeed(db, id)
  if (!saved) throw new Error('A quest foi gravada, mas não pôde ser lida de volta.')
  return saved
}

// Confere o que veio da tela: a ideia é obrigatória (sem os espaços das pontas) e
// pode ter o tamanho que for (o limite de 1.500 letras do V5 saiu em 2026-12-12);
// o título é opcional; o tamanho é um dos quatro ou vazio ("ainda não sei");
// o pull vai de 1 a 3; os humores passam pela mesma arrumação dos fragmentos.
function asSeedInput(input: unknown): SeedInput {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const premise = asTrimmedString(raw['premise'])
  if (premise === '') throw new LibraryDataError('Escreva a ideia da quest antes de pregar no quadro.')

  let size: SeedInput['size'] = null
  if (raw['size'] !== null && raw['size'] !== undefined) {
    size = SEED_SIZES.find((candidate) => candidate === raw['size']) ?? null
    if (!size) throw new LibraryDataError('Pedido inválido: tamanho de quest desconhecido.')
  }

  const pull = raw['pull']
  if (typeof pull !== 'number' || !Number.isInteger(pull) || pull < 1 || pull > MAX_PULL) {
    throw new LibraryDataError(`Pedido inválido: o pull vai de 1 a ${MAX_PULL}.`)
  }

  // Fragmentos anexados: só ids (textos), sem repetir; se vier outra coisa, nenhum.
  const fragmentIds = Array.isArray(raw['fragmentIds'])
    ? [...new Set(raw['fragmentIds'].filter((id): id is string => typeof id === 'string' && id !== ''))]
    : []

  return { title: asTrimmedString(raw['title']), premise, size, pull, moods: asMoodList(raw['moods']), fragmentIds }
}

// ---------------------------------------------------------------------------
// O conto de uma seed ("Pegue essa quest")
// ---------------------------------------------------------------------------

/**
 * Abre o conto de uma seed do quadro. Na primeira vez, aceita a quest: cria o conto
 * vazio, com a data de agora. Devolve a seed (para o painel ao lado) e o conto.
 */
export function openSeedStory(libraryDir: string, id: unknown, now = new Date()): { seed: Seed; story: SeedStory } {
  const seedId = asId(id, 'quest')
  return withLibrary(libraryDir, (db) => {
    if (!seedOnBoard(db, seedId)) throw new LibraryDataError(SEED_NOT_FOUND)
    insertSeedStory(db, seedId, now) // se o conto já existe, nada muda
    const row = getSeedStoryRow(db, seedId)
    if (!row) throw new Error('O conto foi criado, mas não pôde ser lido de volta.')
    return { seed: readBackSeed(db, seedId), story: toSeedStory(row) }
  })
}

/** Grava o texto do conto. As palavras são contadas aqui. Devolve as palavras. */
export function saveSeedStoryText(libraryDir: string, id: unknown, doc: unknown, now = new Date()): number {
  const seedId = asId(id, 'quest')
  if (!isRichTextDoc(doc)) throw new LibraryDataError('Pedido inválido: o texto não está no formato do editor.')
  const wordCount = docWordCount(doc)
  withLibrary(libraryDir, (db) => {
    if (!updateSeedStoryText(db, seedId, JSON.stringify(doc), wordCount, now)) {
      throw new LibraryDataError(STORY_NOT_FOUND)
    }
    insertWritingDay(db, localDateKey(now)) // escrever um conto também conta na semana
  })
  return wordCount
}

/** Grava o título (sem os espaços das pontas; pode ficar vazio) e o idioma do conto. */
export function saveSeedStoryDetails(libraryDir: string, id: unknown, details: unknown, now = new Date()): void {
  const seedId = asId(id, 'quest')
  const raw = (typeof details === 'object' && details !== null ? details : {}) as Record<string, unknown>
  const language = LANGUAGES.find((candidate) => candidate === raw['language'])
  if (!language) throw new LibraryDataError('Pedido inválido: idioma desconhecido.')
  const title = asTrimmedString(raw['title'])
  withLibrary(libraryDir, (db) => {
    if (!updateSeedStoryDetails(db, seedId, title, language, now)) throw new LibraryDataError(STORY_NOT_FOUND)
  })
}

const STORY_NOT_FOUND = 'O conto desta quest não foi encontrado.'

/**
 * "Promover a livro" (S5): cria um livro com todo o conteúdo da seed no Brainstorm
 * (a ideia, os fragmentos e o texto do conto, ver seed-promotion.ts) e tira a seed
 * do quadro. Sem formulário: o título é o do conto, o da seed ou "Sem título"; o
 * idioma é o do conto; autor e gênero ficam vazios (tudo muda depois, em Editar livro).
 * Devolve a pasta e o título do livro novo.
 *
 * O livro e a biblioteca são arquivos diferentes (não dá para gravar os dois de uma
 * vez só), então a ordem foi pensada para nada se perder: primeiro tudo é lido e
 * conferido, sem mudar nada; depois o livro nasce com o Brainstorm; só no fim a seed
 * sai do quadro. Se um passo do meio falhar, o conto continua inteiro na seed.
 */
export function promoteSeedToBook(libraryDir: string, id: unknown, now = new Date()): { folderName: string; title: string } {
  const seedId = asId(id, 'quest')

  // 1. Lê e confere. Um conto danificado é recusado aqui (toSeedStory), antes de criar o livro.
  const { seed, story } = withLibrary(libraryDir, (db) => {
    if (!seedOnBoard(db, seedId)) throw new LibraryDataError(SEED_NOT_FOUND)
    const row = getSeedStoryRow(db, seedId)
    return { seed: readBackSeed(db, seedId), story: row ? toSeedStory(row) : null }
  })
  const title = promotedBookTitle(seed, story)

  // 2. O livro nasce e recebe o Brainstorm.
  const created = createBook(
    libraryDir,
    { title, author: '', genre: '', languages: [story?.language ?? 'pt-BR'], coverColor: DEFAULT_COVER_COLOR },
    now
  )
  if (created.status !== 'created') {
    throw new LibraryDataError(created.status === 'failed' ? created.message : 'Não foi possível criar o livro.')
  }
  const { folderName } = created
  try {
    withBook(libraryDir, folderName, (db) => saveBrainstorm(db, brainstormFromSeed(seed, story), now))
  } catch (error) {
    throw new LibraryDataError(
      `O livro “${title}” foi criado, mas o conto não pôde ser gravado no Brainstorm dele. A quest continua no quadro, com o conto. (${String(error)})`
    )
  }

  // 3. A seed sai do quadro (e o conto guarda em que livro foi parar).
  try {
    withLibrary(libraryDir, (db) =>
      transaction(db, () => {
        if (!markSeedPromoted(db, seedId, now)) throw new Error(SEED_NOT_FOUND)
        setSeedStoryBook(db, seedId, folderName, now)
      })
    )
  } catch (error) {
    throw new LibraryDataError(
      `O livro “${title}” foi criado com o conto, mas a quest não pôde sair do quadro. (${String(error)})`
    )
  }
  return { folderName, title }
}

// Como nas cenas e no Brainstorm: um texto que não dá para ler NUNCA vira página em
// branco (salvar por cima apagaria o que estava lá). A tela mostra o erro.
function toSeedStory(row: SeedStoryRow): SeedStory {
  let doc: RichTextDoc | null = null
  if (row.body !== null) {
    let parsed: unknown
    try {
      parsed = JSON.parse(row.body)
    } catch {
      parsed = undefined
    }
    if (!isRichTextDoc(parsed)) throw new LibraryDataError('O conto desta quest está danificado e não pôde ser lido.')
    doc = parsed
  }
  const language = LANGUAGES.find((candidate) => candidate === row.language) ?? 'pt-BR'
  return {
    seedId: row.seed_id,
    language,
    title: row.title,
    doc,
    wordCount: row.word_count,
    takenAt: row.created_at,
    updatedAt: row.updated_at
  }
}

// ---------------------------------------------------------------------------
// Dias de escrita (a constelação da semana no Início)
// ---------------------------------------------------------------------------

/** Os 7 dias que terminam hoje, do mais antigo a hoje: "2026-12-02" … "2026-12-08". */
export function lastSevenDays(today: Date): string[] {
  // new Date(ano, mês, dia - n) acerta a virada do mês e do ano no relógio do computador.
  return Array.from({ length: 7 }, (_, index) =>
    localDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + index))
  )
}

/**
 * Marca hoje como dia de escrita, depois de salvar o texto de um livro. Nunca dá erro:
 * o texto já foi salvo, e um problema no banco da biblioteca não pode parecer falha
 * ao salvar (só fica no log).
 */
export function noteWritingDay(libraryDir: string, now = new Date()): void {
  try {
    withLibrary(libraryDir, (db) => insertWritingDay(db, localDateKey(now)))
  } catch (error) {
    console.warn(`[inkbound] não foi possível marcar o dia de escrita: ${String(error)}`)
  }
}

/** Quando o texto de um conto foi salvo por último (ISO 8601), para o lembrete de backup. Nenhum: null. */
export function latestSeedStorySavedAt(libraryDir: string): string | null {
  return withLibrary(libraryDir, (db) => latestSeedStoryBodySavedAt(db))
}

/** A semana do Início: os últimos 7 dias, hoje no fim, cada um dizendo se ela escreveu. */
export function writingWeek(libraryDir: string, now = new Date()): WritingDay[] {
  const days = lastSevenDays(now)
  const written = new Set(withLibrary(libraryDir, (db) => writingDaysFrom(db, days[0]!)))
  return days.map((date) => ({ date, wrote: written.has(date) }))
}

// Abre o banco da biblioteca, faz o trabalho e fecha, mesmo se der erro.
function withLibrary<T>(libraryDir: string, work: (db: DatabaseSync) => T): T {
  const db = openLibraryFile(libraryDir)
  try {
    return work(db)
  } finally {
    db.close()
  }
}
