import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { ReadableCopyReport } from '../../shared/backup'
import type { Book } from '../../shared/book'
import { getBook } from '../repositories/book-repo'
import { BOOK_FILE_NAME, openBookFile } from '../storage/book-file'
import { StorageError } from '../storage/errors'
import { LIBRARY_DIR_NAME, LIBRARY_FILE_NAME, openLibraryFile } from '../storage/library-file'
import { isInsideLibrary, isInsideOneDrive, localStamp, pickNewFolder } from './backup-service'
import { bookFilePath } from './library-service'
import type { PdfFonts } from './pdf-export'
import { exportLibraryText, LIBRARY_TEXT_FILE_NAME, windowsText, writeReadableBook } from './readable-export'

// "Salvar uma cópia para ler…": a mesma cópia legível da pasta "Para ler" do backup,
// salva na hora, numa pasta que ela escolhe. Sem os dados para restaurar e sem o
// LEIA PRIMEIRO (ele explica como restaurar, o que não vale aqui).
//
//   Todos os livros (o cartão do backup):
//     <pasta escolhida>\Inkbound para ler 2026-12-08 14h30\
//       O Último Dragão\      ← PDF e .txt de cada idioma, notas, Ilustrações\
//       Moonfall\
//       Stories Board e Commonplace.txt
//
//   Um livro (a Visão geral):
//     <pasta escolhida>\O Último Dragão 2026-12-08 14h30\
//       O Último Dragão (PT).pdf, O Último Dragão (PT).txt, ...
//
// Lida direto da biblioteca: é o que está salvo agora. Como no backup, a pasta é
// montada como "... (incompleto)" e só ganha o nome final no fim.

/** O começo do nome da pasta com todos os livros. */
export const ALL_BOOKS_COPY_NAME = 'Inkbound para ler'

/** Como o Stories Board e o Commonplace aparecem no aviso, quando falham. */
const LIBRARY_TEXT_NAME = 'Stories Board e Commonplace'

export type ReadableCopyDirCheck = { status: 'ok' } | { status: 'invalid'; message: string }

/**
 * A pasta escolhida serve?
 * - Não pode ficar dentro da biblioteca: lá, a pasta da cópia apareceria na estante
 *   como se fosse um livro.
 * - Não pode ser sincronizada com o OneDrive (os livros iriam para a nuvem), como no backup.
 */
export function checkReadableCopyDir(
  targetDir: string,
  libraryDir: string,
  env: Record<string, string | undefined> = process.env
): ReadableCopyDirCheck {
  if (isInsideLibrary(targetDir, libraryDir)) {
    return { status: 'invalid', message: 'A cópia para ler não pode ficar dentro da pasta dos livros. Escolha outra.' }
  }
  if (isInsideOneDrive(targetDir, env)) {
    return {
      status: 'invalid',
      message: 'Essa pasta é sincronizada com o OneDrive: a cópia iria para a nuvem. Escolha outra.'
    }
  }
  return { status: 'ok' }
}

/**
 * Salva a cópia para ler em "targetDir": de um livro só ("folderName") ou, com null,
 * de todos os livros e do Stories Board e Commonplace. Lança StorageError("unavailable")
 * se a pasta não estiver acessível, e erro se o livro pedido não puder ser lido.
 */
export async function saveReadableCopy(
  libraryDir: string,
  targetDir: string,
  fonts: PdfFonts,
  folderName: string | null,
  now = new Date(),
  /** O nome do autor das Configurações (ajuste 5): vai no PDF e no texto de cada livro. */
  author = ''
): Promise<ReadableCopyReport> {
  if (!existsSync(targetDir)) {
    throw new StorageError('unavailable', `A pasta escolhida não está acessível (${targetDir}).`)
  }
  const check = checkReadableCopyDir(targetDir, libraryDir)
  if (check.status === 'invalid') throw new Error(check.message)

  let bookFile: string | null = null
  if (folderName !== null) {
    bookFile = bookFilePath(libraryDir, folderName)
    if (!bookFile || !existsSync(bookFile)) throw new StorageError('not-found', 'Livro não encontrado na biblioteca.')
  }

  const baseName = `${folderName ?? ALL_BOOKS_COPY_NAME} ${localStamp(now)}`
  const { folderName: copyName, finalPath } = pickNewFolder(targetDir, baseName)
  const partialPath = `${finalPath} (incompleto)`
  mkdirSync(partialPath)

  try {
    let books = 0
    const failed: string[] = []

    if (folderName !== null && bookFile !== null) {
      // Um livro: os arquivos direto na pasta da cópia. Se não der, a cópia não sai.
      await withBookFile(bookFile, (db, book) => writeReadableBook(db, { ...book, author }, folderName, partialPath, fonts))
      books = 1
    } else {
      for (const name of bookFolders(libraryDir)) {
        const bookDir = join(partialPath, name)
        try {
          await withBookFile(join(libraryDir, name, BOOK_FILE_NAME), (db, book) =>
            writeReadableBook(db, { ...book, author }, name, bookDir, fonts)
          )
          books++
        } catch (error) {
          // Livro danificado (ou outro erro): fica de fora, sem pasta pela metade, e o aviso diz qual.
          console.error(`[inkbound] cópia para ler de "${name}" não foi gerada:`, error)
          rmSync(bookDir, { recursive: true, force: true })
          failed.push(name)
        }
      }
      if (!writeLibraryText(libraryDir, partialPath)) failed.push(LIBRARY_TEXT_NAME)
    }

    renameSync(partialPath, finalPath)
    return { folderName: copyName, path: finalPath, books, failed }
  } catch (error) {
    // Não deixa uma cópia pela metade. Se nem apagar der (HD desconectado), segue.
    try {
      rmSync(partialPath, { recursive: true, force: true })
    } catch {
      // ignora: o erro que importa é o original
    }
    throw error
  }
}

/** As pastas de livro da biblioteca (as que começam com ".", como a .lixeira, ficam de fora). */
function bookFolders(libraryDir: string): string[] {
  if (!existsSync(libraryDir)) return []
  return readdirSync(libraryDir, { withFileTypes: true })
    .filter((item) => item.isDirectory() && !item.name.startsWith('.'))
    .filter((item) => existsSync(join(libraryDir, item.name, BOOK_FILE_NAME)))
    .map((item) => item.name)
}

/**
 * Abre o livro, entrega a conexão para "work" e fecha no fim. Como o withBook, mas
 * espera o "work" terminar: o banco só fecha depois dos PDFs prontos.
 */
async function withBookFile<T>(
  filePath: string,
  work: (db: DatabaseSync, book: Book) => Promise<T>
): Promise<T> {
  const db = openBookFile(filePath)
  try {
    const book = getBook(db)
    if (!book) throw new StorageError('corrupt', 'O arquivo não tem as informações do livro.')
    return await work(db, book)
  } finally {
    db.close()
  }
}

/**
 * Grava "Stories Board e Commonplace.txt", se a biblioteca já tem o banco dela.
 * Devolve false se falhou (os livros continuam na cópia).
 */
function writeLibraryText(libraryDir: string, copyDir: string): boolean {
  if (!existsSync(join(libraryDir, LIBRARY_DIR_NAME, LIBRARY_FILE_NAME))) return true
  try {
    const db = openLibraryFile(libraryDir)
    try {
      writeFileSync(join(copyDir, LIBRARY_TEXT_FILE_NAME), windowsText(exportLibraryText(db)), 'utf8')
    } finally {
      db.close()
    }
    return true
  } catch (error) {
    console.error('[inkbound] Stories Board e Commonplace em texto não foram gerados:', error)
    return false
  }
}
