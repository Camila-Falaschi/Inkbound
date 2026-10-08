import type { DatabaseSync } from 'node:sqlite'
import type { Fragment, FragmentInput, MoodCount } from '../../shared/library-data'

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

/** Uma linha da tabela fragment (os humores ficam em outra tabela). */
type FragmentRow = Omit<Fragment, 'moods'>

/** O que vai para a tabela fragment ao criar ou mudar (os humores vão à parte). */
export type FragmentFields = Omit<FragmentInput, 'moods'> & { id: string }

/** Fragmentos fora da lixeira, os mais novos primeiro, cada um com os seus humores. */
export function listFragments(db: DatabaseSync): Fragment[] {
  // "rowid" desempata fragmentos criados no mesmo milissegundo: o último gravado vem antes.
  const rows = db
    .prepare(`SELECT ${FRAGMENT_COLUMNS} FROM fragment WHERE deleted_at IS NULL ORDER BY created_at DESC, rowid DESC`)
    .all() as unknown as FragmentRow[]

  // Os humores de todos os fragmentos numa consulta só, agrupados por fragmento.
  const links = db
    .prepare(
      `SELECT fm.fragment_id AS fragmentId, m.name
       FROM fragment_mood fm
       JOIN mood m ON m.id = fm.mood_id
       JOIN fragment f ON f.id = fm.fragment_id
       WHERE f.deleted_at IS NULL
       ORDER BY fm.fragment_id, fm.position`
    )
    .all() as { fragmentId: string; name: string }[]
  const moods = new Map<string, string[]>()
  for (const link of links) moods.set(link.fragmentId, [...(moods.get(link.fragmentId) ?? []), link.name])

  return rows.map((row) => ({ ...row, moods: moods.get(row.id) ?? [] }))
}

export function getFragment(db: DatabaseSync, id: string): Fragment | null {
  const row = db.prepare(`SELECT ${FRAGMENT_COLUMNS} FROM fragment WHERE id = ?`).get(id) as FragmentRow | undefined
  if (!row) return null
  const moods = db
    .prepare(
      `SELECT m.name FROM fragment_mood fm JOIN mood m ON m.id = fm.mood_id
       WHERE fm.fragment_id = ? ORDER BY fm.position`
    )
    .all(id) as { name: string }[]
  return { ...row, moods: moods.map((mood) => mood.name) }
}

export function insertFragment(db: DatabaseSync, fragment: FragmentFields, now: Date): void {
  const { id, kind, text, source, meaning } = fragment
  db.prepare(
    `INSERT INTO fragment (id, kind, text, source, meaning, created_at, updated_at)
     VALUES (:id, :kind, :text, :source, :meaning, :now, :now)`
  ).run({ id, kind, text, source, meaning, now: now.toISOString() })
}

// As funções abaixo devolvem se acharam o fragmento no estado esperado
// ("changes" = quantas linhas o UPDATE mudou: 0 quer dizer que não achou).

/** Muda um fragmento fora da lixeira. A data de criação fica (o lugar no mural não muda). */
export function updateFragment(db: DatabaseSync, fragment: FragmentFields, now: Date): boolean {
  const { id, kind, text, source, meaning } = fragment
  const result = db
    .prepare(
      `UPDATE fragment SET kind = :kind, text = :text, source = :source, meaning = :meaning, updated_at = :now
       WHERE id = :id AND deleted_at IS NULL`
    )
    .run({ id, kind, text, source, meaning, now: now.toISOString() })
  return Number(result.changes) > 0
}

/** Põe um fragmento na lixeira, com a data da exclusão. */
export function markFragmentDeleted(db: DatabaseSync, id: string, deletedAt: string): boolean {
  const result = db
    .prepare(
      `UPDATE fragment SET deleted_at = :deletedAt, updated_at = :deletedAt
       WHERE id = :id AND deleted_at IS NULL`
    )
    .run({ id, deletedAt })
  return Number(result.changes) > 0
}

/** Tira da lixeira, se a data da exclusão for a mesma (o Desfazer daquela exclusão). */
export function undeleteFragment(db: DatabaseSync, id: string, deletedAt: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE fragment SET deleted_at = NULL, updated_at = :now WHERE id = :id AND deleted_at = :deletedAt')
    .run({ id, deletedAt, now: now.toISOString() })
  return Number(result.changes) > 0
}

// --- Humores ----------------------------------------------------------------------------

/** O número de um humor pelo nome (já arrumado). Se o humor ainda não existe, cria. */
export function moodId(db: DatabaseSync, name: string, now: Date): number {
  db.prepare('INSERT INTO mood (name, created_at) VALUES (?, ?) ON CONFLICT (name) DO NOTHING').run(
    name,
    now.toISOString()
  )
  const row = db.prepare('SELECT id FROM mood WHERE name = ?').get(name) as { id: number }
  return row.id
}

/** Troca os humores de um fragmento pela lista dada, guardando a ordem dela. */
export function setFragmentMoods(db: DatabaseSync, fragmentId: string, moodIds: readonly number[]): void {
  db.prepare('DELETE FROM fragment_mood WHERE fragment_id = ?').run(fragmentId)
  const insert = db.prepare('INSERT INTO fragment_mood (fragment_id, mood_id, position) VALUES (?, ?, ?)')
  moodIds.forEach((id, position) => insert.run(fragmentId, id, position))
}

/** Humores em uso: só os que têm algum fragmento fora da lixeira, com quantos são. */
export function moodCounts(db: DatabaseSync): MoodCount[] {
  return db
    .prepare(
      `SELECT m.name, count(*) AS count
       FROM mood m
       JOIN fragment_mood fm ON fm.mood_id = m.id
       JOIN fragment f ON f.id = fm.fragment_id
       WHERE f.deleted_at IS NULL
       GROUP BY m.id`
    )
    .all() as unknown as MoodCount[]
}
