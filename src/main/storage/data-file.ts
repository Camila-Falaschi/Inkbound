import { existsSync, rmSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import { openDatabase } from './database'
import { StorageError } from './errors'
import { getSchemaVersion, migrate, type Migration } from './migrate'
import { createSafetyCopy } from './safety-copy'

// Arquivos de dados do Inkbound: cada um é um banco SQLite com as próprias
// migrações. Hoje são dois tipos:
//   - o arquivo de cada livro (livro.inkbound, ver book-file.ts);
//   - o banco da biblioteca, com o Stories Board e o Commonplace (ver library-file.ts).
// Os dois são criados e abertos com as mesmas proteções, que moram aqui.
// Quem recebe a conexão aberta é responsável por fechá-la (db.close()).

/** De que arquivo se trata, para as mensagens de erro: "o arquivo do livro". */
export type DataFileLabel = 'do livro' | 'da biblioteca'

// Códigos de erro do SQLite que indicam arquivo danificado ou que não é um banco.
const SQLITE_CORRUPT = 11
const SQLITE_NOTADB = 26

/**
 * Cria um arquivo novo, já com as tabelas ("fill" grava os dados iniciais, se houver).
 * Recusa criar se já existir um arquivo no caminho: nunca sobrescreve nada.
 */
export function createDataFile(
  filePath: string,
  migrations: readonly Migration[],
  label: DataFileLabel,
  fill?: (db: DatabaseSync) => void
): DatabaseSync {
  if (existsSync(filePath)) {
    throw new StorageError('already-exists', `Já existe um arquivo ${label} em ${filePath}.`)
  }

  const db = openDatabase(filePath)
  try {
    migrate(db, migrations)
    fill?.(db)
    return db
  } catch (error) {
    // Se a criação falhou no meio, não deixa para trás um arquivo pela metade.
    db.close()
    removeDatabaseFiles(filePath)
    throw error
  }
}

/**
 * Abre um arquivo existente: confere a integridade e aplica as migrações que faltarem.
 * Antes de migrar, guarda uma cópia de segurança de como o arquivo estava.
 * Se o arquivo não existir, falha em vez de criar um vazio no lugar
 * (isso esconderia o problema real, como uma pasta movida ou um HD desconectado).
 */
export function openDataFile(filePath: string, migrations: readonly Migration[], label: DataFileLabel): DatabaseSync {
  if (!existsSync(filePath)) {
    throw new StorageError('not-found', `O arquivo ${label} não foi encontrado: ${filePath}.`)
  }

  let db: DatabaseSync
  try {
    db = openDatabase(filePath)
  } catch (error) {
    throw asCorruptError(error, filePath, label)
  }

  try {
    checkIntegrity(db, filePath, label)

    // Antes de atualizar a estrutura de um arquivo que já existe, guarda uma cópia
    // de como ele estava. Se a cópia falhar (ex.: disco cheio), o arquivo NÃO é
    // atualizado: melhor não abrir do que mexer sem rede de proteção.
    const latest = migrations.at(-1)?.version ?? 0
    if (getSchemaVersion(db) < latest) {
      createSafetyCopy(db, filePath, `antes-da-versao-${latest}`)
    }

    migrate(db, migrations)
    return db
  } catch (error) {
    db.close()
    throw asCorruptError(error, filePath, label)
  }
}

// PRAGMA quick_check percorre o arquivo procurando páginas danificadas.
// Responde uma única linha "ok" quando está tudo bem.
function checkIntegrity(db: DatabaseSync, filePath: string, label: DataFileLabel): void {
  const rows = db.prepare('PRAGMA quick_check').all() as { quick_check: string }[]
  if (rows.length !== 1 || rows[0]?.quick_check !== 'ok') {
    const problems = rows.map((row) => row.quick_check).join('; ')
    throw new StorageError('corrupt', `O arquivo ${label} está danificado (${filePath}): ${problems}`)
  }
}

// Traduz os erros "arquivo danificado" do SQLite para o nosso StorageError.
// Qualquer outro erro (sem permissão, disco cheio...) segue como veio.
function asCorruptError(error: unknown, filePath: string, label: DataFileLabel): unknown {
  const errcode = (error as { errcode?: number }).errcode
  if (errcode === SQLITE_CORRUPT || errcode === SQLITE_NOTADB) {
    return new StorageError('corrupt', `O arquivo ${label} não é válido ou está danificado: ${filePath}.`, {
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
