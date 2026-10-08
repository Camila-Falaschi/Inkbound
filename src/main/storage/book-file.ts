import type { DatabaseSync } from 'node:sqlite'
import type { BookInfo } from '../../shared/book'
import { insertBook } from '../repositories/book-repo'
import { createDataFile, openDataFile } from './data-file'
import { transaction } from './database'
import type { Migration } from './migrate'
import { MIGRATIONS } from './migrations'

// O arquivo de um livro (ex.: D:\Inkbound\Livros\O Último Dragão\livro.inkbound)
// é um banco SQLite. As proteções ao criar e abrir (integridade, cópia antes de
// migrar) moram em data-file.ts, que também serve ao banco da biblioteca.
// Quem recebe a conexão aberta é responsável por fechá-la (db.close()).

/** Nome do arquivo do livro dentro da pasta de cada livro. */
export const BOOK_FILE_NAME = 'livro.inkbound'

/**
 * Cria um arquivo de livro novo, já com as tabelas e as informações do livro.
 * Recusa criar se já existir um arquivo no caminho: nunca sobrescreve um livro.
 */
export function createBookFile(filePath: string, info: BookInfo, now = new Date()): DatabaseSync {
  return createDataFile(filePath, MIGRATIONS, 'do livro', (db) => transaction(db, () => insertBook(db, info, now)))
}

/**
 * Abre um livro existente: confere a integridade e aplica as migrações que faltarem.
 * Se o arquivo não existir, falha em vez de criar um livro vazio no lugar.
 * "migrations" só muda nos testes; o app usa sempre a lista oficial.
 */
export function openBookFile(filePath: string, migrations: readonly Migration[] = MIGRATIONS): DatabaseSync {
  return openDataFile(filePath, migrations, 'do livro')
}
