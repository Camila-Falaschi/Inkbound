import type { DatabaseSync } from 'node:sqlite'
import { transaction } from './database'
import { StorageError } from './errors'

// Migrações: a forma de evoluir o banco sem perder dados.
// Cada migração é um script SQL numerado (001, 002, ...). O próprio arquivo
// do livro guarda o número da última que recebeu (PRAGMA user_version).
// Ao abrir um livro, o app aplica só as que faltam, em ordem.
//
// Regra de ouro: uma migração que já foi usada NUNCA é editada.
// Para mudar o banco, cria-se a próxima.

export interface Migration {
  version: number
  name: string
  sql: string
}

export function getSchemaVersion(db: DatabaseSync): number {
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number }
  return row.user_version
}

/** Aplica as migrações que faltam e devolve a versão final do banco. */
export function migrate(db: DatabaseSync, migrations: readonly Migration[]): number {
  assertSequential(migrations)

  const latest = migrations.at(-1)?.version ?? 0
  const current = getSchemaVersion(db)

  // Um arquivo de uma versão mais nova do app pode ter tabelas que esta versão
  // não conhece. Mexer nele poderia estragar dados, então a abertura é recusada.
  if (current > latest) {
    throw new StorageError(
      'too-new',
      `Este livro foi salvo por uma versão mais nova do Inkbound (banco v${current}; este app conhece até a v${latest}).`
    )
  }

  for (const migration of migrations) {
    if (migration.version <= current) continue

    // Cada migração roda numa transação: se falhar no meio, o banco volta
    // exatamente como estava, inclusive o número da versão.
    transaction(db, () => {
      db.exec(migration.sql)
      // PRAGMA não aceita parâmetros (?), por isso o número vai direto no texto.
      // É seguro: o valor vem da lista do código, nunca de algo digitado.
      db.exec(`PRAGMA user_version = ${migration.version}`)
    })
  }

  return getSchemaVersion(db)
}

// Proteção contra erro de programação: versões devem ser 1, 2, 3... sem pular.
function assertSequential(migrations: readonly Migration[]): void {
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new Error(
        `Migração fora de ordem: "${migration.name}" tem versão ${migration.version}, esperado ${index + 1}.`
      )
    }
  })
}
