import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { createDataFile, openDataFile } from './data-file'
import type { Migration } from './migrate'
import { LIBRARY_MIGRATIONS } from './library-migrations'

// O banco da biblioteca: o que não pertence a nenhum livro (Stories Board e Commonplace).
//
//   D:\Inkbound\Livros\
//     .biblioteca\
//       biblioteca.inkbound
//       .seguranca\...        ← cópias automáticas, como nos livros
//
// O ponto no começo do nome faz a estante ignorar a pasta (como a .lixeira).

export const LIBRARY_DIR_NAME = '.biblioteca'
export const LIBRARY_FILE_NAME = 'biblioteca.inkbound'

export function libraryFilePath(libraryDir: string): string {
  return join(libraryDir, LIBRARY_DIR_NAME, LIBRARY_FILE_NAME)
}

/**
 * Abre o banco da biblioteca, com as mesmas proteções dos livros (integridade,
 * cópia antes de migrar). Na primeira vez, cria a pasta e o arquivo.
 * "migrations" só muda nos testes.
 */
export function openLibraryFile(
  libraryDir: string,
  migrations: readonly Migration[] = LIBRARY_MIGRATIONS
): DatabaseSync {
  const filePath = libraryFilePath(libraryDir)
  if (!existsSync(filePath)) {
    mkdirSync(dirname(filePath), { recursive: true })
    return createDataFile(filePath, migrations, 'da biblioteca')
  }
  return openDataFile(filePath, migrations, 'da biblioteca')
}
