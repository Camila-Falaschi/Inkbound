import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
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
  type SeedInput
} from '../../shared/library-data'
import {
  activeFragmentIds,
  countFragments,
  countSeedsOnBoard,
  getFragment,
  getSeed,
  insertFragment,
  insertSeed,
  listFragments,
  listSeedsOnBoard,
  markFragmentDeleted,
  markSeedDeleted,
  moodCounts,
  moodId,
  moodUses,
  setFragmentMoods,
  setSeedFragments,
  setSeedMoods,
  undeleteFragment,
  undeleteSeed,
  updateFragment,
  updateSeed
} from '../repositories/library-data-repo'
import { transaction } from '../storage/database'
import { libraryFilePath, openLibraryFile } from '../storage/library-file'
import { createSafetyCopy, listSafetyCopies, needsSafetyCopy, restoreLatestSafetyCopy } from '../storage/safety-copy'

// Regras do banco da biblioteca (Story Seeds e Commonplace): o que não pertence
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
function asId(value: unknown, what: 'fragmento' | 'seed'): string {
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
// Story Seeds: o quadro de quests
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
  const seed = { id: asId(id, 'seed'), ...asSeedInput(input) }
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
  const seedId = asId(id, 'seed')
  const deletedAt = now.toISOString()
  withLibrary(libraryDir, (db) => {
    if (!markSeedDeleted(db, seedId, deletedAt)) throw new LibraryDataError(SEED_NOT_FOUND)
  })
  return deletedAt
}

/** Desfaz uma exclusão: a seed volta ao quadro, se a data for a daquela exclusão. */
export function restoreSeed(libraryDir: string, id: unknown, deletedAt: unknown, now = new Date()): void {
  const seedId = asId(id, 'seed')
  if (typeof deletedAt !== 'string') throw new LibraryDataError('Pedido inválido: exclusão sem data.')
  withLibrary(libraryDir, (db) => {
    if (!undeleteSeed(db, seedId, deletedAt, now)) {
      throw new LibraryDataError('Esta seed não está mais na lixeira.')
    }
  })
}

const SEED_NOT_FOUND = 'Seed não encontrada no quadro (talvez já tenha sido excluída).'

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
  if (!saved) throw new Error('A seed foi gravada, mas não pôde ser lida de volta.')
  return saved
}

// Confere o que veio da tela: a ideia é obrigatória (sem os espaços das pontas);
// o título é opcional; o tamanho é um dos quatro ou vazio ("ainda não sei");
// o pull vai de 1 a 3; os humores passam pela mesma arrumação dos fragmentos.
function asSeedInput(input: unknown): SeedInput {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const premise = asTrimmedString(raw['premise'])
  if (premise === '') throw new LibraryDataError('Escreva a ideia da seed antes de pregar no quadro.')

  let size: SeedInput['size'] = null
  if (raw['size'] !== null && raw['size'] !== undefined) {
    size = SEED_SIZES.find((candidate) => candidate === raw['size']) ?? null
    if (!size) throw new LibraryDataError('Pedido inválido: tamanho de seed desconhecido.')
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

// Abre o banco da biblioteca, faz o trabalho e fecha, mesmo se der erro.
function withLibrary<T>(libraryDir: string, work: (db: DatabaseSync) => T): T {
  const db = openLibraryFile(libraryDir)
  try {
    return work(db)
  } finally {
    db.close()
  }
}
