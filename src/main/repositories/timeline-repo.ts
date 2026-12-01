import type { DatabaseSync } from 'node:sqlite'
import type { TimelineEvent, TimelineEventInput } from '../../shared/timeline'

// SQL da tabela timeline_event (ver a migração 009). Sem regras: quem decide o que
// pode é o timeline-service.

const COLUMNS = `id, title, year, when_text AS "when", notes, position,
  created_at AS createdAt, updated_at AS updatedAt`

/** Os eventos do livro (fora da lixeira), na ordem da linha do tempo. */
export function listEventRows(db: DatabaseSync): TimelineEvent[] {
  return db
    .prepare(
      `SELECT ${COLUMNS} FROM timeline_event WHERE deleted_at IS NULL
       ORDER BY year, position, created_at, rowid`
    )
    .all() as unknown as TimelineEvent[]
}

/** Um evento fora da lixeira, ou null. */
export function getEventRow(db: DatabaseSync, id: string): TimelineEvent | null {
  const row = db.prepare(`SELECT ${COLUMNS} FROM timeline_event WHERE id = ? AND deleted_at IS NULL`).get(id)
  return (row as unknown as TimelineEvent | undefined) ?? null
}

/** A próxima posição num ano (depois do último evento daquele ano). */
export function nextPositionIn(db: DatabaseSync, year: number): number {
  const row = db
    .prepare('SELECT MAX(position) AS last FROM timeline_event WHERE year = ? AND deleted_at IS NULL')
    .get(year) as { last: number | null }
  return (row.last ?? -1) + 1
}

export function insertEvent(db: DatabaseSync, id: string, year: number, position: number, now: Date): void {
  db.prepare(
    `INSERT INTO timeline_event (id, year, position, created_at, updated_at)
     VALUES (:id, :year, :position, :now, :now)`
  ).run({ id, year, position, now: now.toISOString() })
}

/** Grava o que o painel mandou (e a posição, que muda quando o ano muda). Devolve se achou. */
export function updateEvent(
  db: DatabaseSync,
  id: string,
  input: TimelineEventInput,
  position: number,
  now: Date
): boolean {
  const result = db
    .prepare(
      `UPDATE timeline_event
       SET title = :title, year = :year, when_text = :when, notes = :notes, position = :position, updated_at = :now
       WHERE id = :id AND deleted_at IS NULL`
    )
    .run({ id, ...input, position, now: now.toISOString() })
  return Number(result.changes) > 0
}

export function markEventDeleted(db: DatabaseSync, id: string, deletedAt: string): boolean {
  const result = db
    .prepare('UPDATE timeline_event SET deleted_at = :deletedAt, updated_at = :deletedAt WHERE id = :id AND deleted_at IS NULL')
    .run({ id, deletedAt })
  return Number(result.changes) > 0
}

/** Os ids dos eventos de um ano (fora da lixeira), na ordem de agora. */
export function eventIdsIn(db: DatabaseSync, year: number): string[] {
  return (
    db
      .prepare('SELECT id FROM timeline_event WHERE year = ? AND deleted_at IS NULL ORDER BY position, created_at, rowid')
      .all(year) as unknown as { id: string }[]
  ).map((row) => row.id)
}

/** Grava a ordem: cada id recebe a sua posição na lista (0, 1, 2...). */
export function setEventPositions(db: DatabaseSync, ids: string[], now: Date): void {
  const update = db.prepare('UPDATE timeline_event SET position = :position, updated_at = :now WHERE id = :id')
  ids.forEach((id, position) => update.run({ id, position, now: now.toISOString() }))
}

/** O ano do marco "A história começa", ou null (sem marco). */
export function getStoryStartYear(db: DatabaseSync): number | null {
  const row = db.prepare('SELECT story_start_year AS year FROM timeline_settings WHERE id = 1').get() as
    | { year: number | null }
    | undefined
  return row?.year ?? null
}

export function setStoryStartYear(db: DatabaseSync, year: number | null): void {
  db.prepare('UPDATE timeline_settings SET story_start_year = ? WHERE id = 1').run(year)
}

/** Tira da lixeira, se a data da exclusão for a mesma (o Desfazer daquela exclusão). */
export function undeleteEvent(db: DatabaseSync, id: string, deletedAt: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE timeline_event SET deleted_at = NULL, updated_at = :now WHERE id = :id AND deleted_at = :deletedAt')
    .run({ id, deletedAt, now: now.toISOString() })
  return Number(result.changes) > 0
}
