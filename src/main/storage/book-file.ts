import { existsSync, rmSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import type { BookInfo } from '../../shared/book'
import { insertBook } from '../repositories/book-repo'
import { openDatabase, transaction } from './database'
import { StorageError } from './errors'
import { getSchemaVersion, migrate, type Migration } from './migrate'
import { MIGRATIONS } from './migrations'
import { createSafetyCopy } from './safety-copy'

// O arquivo de um livro (ex.: D:\Inkbound\Livros\O Último Dragão\livro.inkbound)
// é um banco SQLite. Este módulo cria e abre esses arquivos com segurança.
// Quem recebe a conexão aberta é responsável por fechá-la (db.close()).

/** Nome do arquivo do livro dentro da pasta de cada livro. */
export const BOOK_FILE_NAME = 'livro.inkbound'

// Códigos de erro do SQLite que indicam arquivo danificado ou que não é um banco.
const SQLITE_CORRUPT = 11
const SQLITE_NOTADB = 26

/**
 * Cria um arquivo de livro novo, já com as tabelas e as informações do livro.
 * Recusa criar se já existir um arquivo no caminho: nunca sobrescreve um livro.
 */
export function createBookFile(filePath: string, info: BookInfo, now = new Date()): DatabaseSync {
  if (existsSync(filePath)) {
    throw new StorageError('already-exists', `Já existe um livro em ${filePath}.`)
  }

  const db = openDatabase(filePath)
  try {
    migrate(db, MIGRATIONS)
    transaction(db, () => insertBook(db, info, now))
    return db
  } catch (error) {
    // Se a criação falhou no meio, não deixa para trás um arquivo pela metade.
    db.close()
    removeDatabaseFiles(filePath)
    throw error
  }
}

/**
 * Abre um livro existente: confere a integridade e aplica as migrações que faltarem.
 * Se o arquivo não existir, falha em vez de criar um livro vazio no lugar
 * (isso esconderia o problema real, como uma pasta movida ou um HD desconectado).
 * "migrations" só muda nos testes; o app usa sempre a lista oficial.
 */
export function openBookFile(filePath: string, migrations: readonly Migration[] = MIGRATIONS): DatabaseSync {
  if (!existsSync(filePath)) {
    throw new StorageError('not-found', `O arquivo do livro não foi encontrado: ${filePath}.`)
  }

  let db: DatabaseSync
  try {
    db = openDatabase(filePath)
  } catch (error) {
    throw asCorruptError(error, filePath)
  }

  try {
    checkIntegrity(db, filePath)

    // Antes de atualizar a estrutura de um livro que já existe, guarda uma cópia
    // de como ele estava. Se a cópia falhar (ex.: disco cheio), o livro NÃO é
    // atualizado: melhor não abrir do que mexer sem rede de proteção.
    const latest = migrations.at(-1)?.version ?? 0
    if (getSchemaVersion(db) < latest) {
      createSafetyCopy(db, filePath, `antes-da-versao-${latest}`)
    }

    migrate(db, migrations)
    return db
  } catch (error) {
    db.close()
    throw asCorruptError(error, filePath)
  }
}

// PRAGMA quick_check percorre o arquivo procurando páginas danificadas.
// Responde uma única linha "ok" quando está tudo bem.
function checkIntegrity(db: DatabaseSync, filePath: string): void {
  const rows = db.prepare('PRAGMA quick_check').all() as { quick_check: string }[]
  if (rows.length !== 1 || rows[0]?.quick_check !== 'ok') {
    const problems = rows.map((row) => row.quick_check).join('; ')
    throw new StorageError('corrupt', `O arquivo do livro está danificado (${filePath}): ${problems}`)
  }
}

// Traduz os erros "arquivo danificado" do SQLite para o nosso StorageError.
// Qualquer outro erro (sem permissão, disco cheio...) segue como veio.
function asCorruptError(error: unknown, filePath: string): unknown {
  const errcode = (error as { errcode?: number }).errcode
  if (errcode === SQLITE_CORRUPT || errcode === SQLITE_NOTADB) {
    return new StorageError('corrupt', `O arquivo não é um livro válido ou está danificado: ${filePath}.`, {
      cause: error
    })
  }
  return error
}

// Um banco em modo WAL pode ter dois arquivos auxiliares ao lado: -wal e -shm.
function removeDatabaseFiles(filePath: string): void {
  for (const suffix of ['', '-wal', '-shm']) {
    rmSync(filePath + suffix, { force: true })
  }
}
