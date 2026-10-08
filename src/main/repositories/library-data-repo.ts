import type { DatabaseSync } from 'node:sqlite'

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
