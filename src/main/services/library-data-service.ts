import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import { FRAGMENT_KINDS, type Fragment, type FragmentInput, type LibraryCounts } from '../../shared/library-data'
import {
  countFragments,
  countSeedsOnBoard,
  getFragment,
  insertFragment,
  listFragments
} from '../repositories/library-data-repo'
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
    return { fragments: countFragments(db), seeds: countSeedsOnBoard(db) }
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
    insertFragment(db, fragment, now)
    const saved = getFragment(db, fragment.id)
    if (!saved) throw new Error('O fragmento foi gravado, mas não pôde ser lido de volta.')
    return saved
  })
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
    meaning: kind === 'word' ? asTrimmedString(raw['meaning']) : ''
  }
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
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
