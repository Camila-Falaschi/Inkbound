import type { DatabaseSync } from 'node:sqlite'
import type { Fragment, FragmentKind } from '../../shared/library-data'

// SQL do banco da biblioteca (Story Seeds e Commonplace). Sem regras: quem
// decide o que pode é o library-data-service.

/** Fragmentos do Commonplace fora da lixeira. */
export function countFragments(db: DatabaseSync): number {
  const row = db.prepare('SELECT count(*) AS total FROM fragment WHERE deleted_at IS NULL').get() as {
    total: number
  }
  return row.total
}

/** Seeds no quadro: fora da lixeira e ainda não promovidas a livro. */
export function countSeedsOnBoard(db: DatabaseSync): number {
  const row = db
    .prepare('SELECT count(*) AS total FROM seed WHERE deleted_at IS NULL AND promoted_at IS NULL')
    .get() as { total: number }
  return row.total
}

// --- Fragmentos (Commonplace) ------------------------------------------------------

// Colunas do banco (snake_case) com os nomes que as telas usam (camelCase).
const FRAGMENT_COLUMNS = `id, kind, text, source, meaning, created_at AS createdAt, updated_at AS updatedAt`

/** Fragmentos fora da lixeira, os mais novos primeiro. */
export function listFragments(db: DatabaseSync): Fragment[] {
  // "rowid" desempata fragmentos criados no mesmo milissegundo: o último gravado vem antes.
  return db
    .prepare(`SELECT ${FRAGMENT_COLUMNS} FROM fragment WHERE deleted_at IS NULL ORDER BY created_at DESC, rowid DESC`)
    .all() as unknown as Fragment[]
}

export function getFragment(db: DatabaseSync, id: string): Fragment | null {
  const row = db.prepare(`SELECT ${FRAGMENT_COLUMNS} FROM fragment WHERE id = ?`).get(id) as Fragment | undefined
  return row ?? null
}

export function insertFragment(
  db: DatabaseSync,
  fragment: { id: string; kind: FragmentKind; text: string; source: string; meaning: string },
  now: Date
): void {
  db.prepare(
    `INSERT INTO fragment (id, kind, text, source, meaning, created_at, updated_at)
     VALUES (:id, :kind, :text, :source, :meaning, :now, :now)`
  ).run({ ...fragment, now: now.toISOString() })
}
