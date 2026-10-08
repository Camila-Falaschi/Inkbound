import { existsSync } from 'node:fs'
import type { LibraryCounts } from '../../shared/library-data'
import { countFragments, countSeedsOnBoard } from '../repositories/library-data-repo'
import { libraryFilePath, openLibraryFile } from '../storage/library-file'
import { createSafetyCopy, listSafetyCopies, needsSafetyCopy, restoreLatestSafetyCopy } from '../storage/safety-copy'

// Regras do banco da biblioteca (Story Seeds e Commonplace): o que não pertence
// a nenhum livro. Cada função abre o banco, faz o que precisa e fecha.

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
