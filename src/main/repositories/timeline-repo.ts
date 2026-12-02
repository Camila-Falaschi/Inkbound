import type { DatabaseSync } from 'node:sqlite'
import type { TimelineEvent, TimelineEventInput } from '../../shared/timeline'

// SQL das tabelas timeline_event (migração 009), timeline_settings (010) e das
// ligações event_character e event_chapter (011) e event_place (013). Sem regras: quem decide o que pode
// é o timeline-service.

const COLUMNS = `id, title, year, when_text AS "when", notes, position,
  created_at AS createdAt, updated_at AS updatedAt`

type EventRow = Omit<TimelineEvent, 'characterIds' | 'chapterIds' | 'placeIds'>

/** Os eventos do livro (fora da lixeira), na ordem da linha do tempo, com as ligações. */
export function listEventRows(db: DatabaseSync): TimelineEvent[] {
  const rows = db
    .prepare(
      `SELECT ${COLUMNS} FROM timeline_event WHERE deleted_at IS NULL
       ORDER BY year, position, created_at, rowid`
    )
    .all() as unknown as EventRow[]
  const links = eventLinks(db, null)
  return rows.map((row) => withLinks(row, links))
}

/** Um evento fora da lixeira, ou null. */
export function getEventRow(db: DatabaseSync, id: string): TimelineEvent | null {
  const row = db.prepare(`SELECT ${COLUMNS} FROM timeline_event WHERE id = ? AND deleted_at IS NULL`).get(id) as
    | EventRow
    | undefined
  return row ? withLinks(row, eventLinks(db, id)) : null
}

// --- Ligações ---------------------------------------------------------------------------

interface Links {
  characters: Map<string, string[]>
  chapters: Map<string, string[]>
  places: Map<string, string[]>
}

/** As ligações de um evento, como o painel manda (cada lista na ordem do painel). */
export interface EventLinkIds {
  characterIds: string[]
  chapterIds: string[]
  placeIds: string[]
}

/**
 * As ligações com personagens, capítulos e lugares fora da lixeira (onlyOf: só as de um
 * evento). Na mesma posição (uma ligação que voltou da lixeira e uma salva depois), vem
 * primeiro a mais antiga (rowid).
 */
function eventLinks(db: DatabaseSync, onlyOf: string | null): Links {
  const characters = db
    .prepare(
      `SELECT link.event_id AS eventId, link.character_id AS id FROM event_character link
       JOIN character ON character.id = link.character_id AND character.deleted_at IS NULL
       WHERE :onlyOf IS NULL OR link.event_id = :onlyOf
       ORDER BY link.event_id, link.position, link.rowid`
    )
    .all({ onlyOf }) as unknown as { eventId: string; id: string }[]
  const chapters = db
    .prepare(
      `SELECT link.event_id AS eventId, link.chapter_id AS id FROM event_chapter link
       JOIN manuscript_item item ON item.id = link.chapter_id AND item.deleted_at IS NULL
       WHERE :onlyOf IS NULL OR link.event_id = :onlyOf
       ORDER BY link.event_id, link.position, link.rowid`
    )
    .all({ onlyOf }) as unknown as { eventId: string; id: string }[]
  const places = db
    .prepare(
      `SELECT link.event_id AS eventId, link.place_id AS id FROM event_place link
       JOIN place ON place.id = link.place_id AND place.deleted_at IS NULL
       WHERE :onlyOf IS NULL OR link.event_id = :onlyOf
       ORDER BY link.event_id, link.position, link.rowid`
    )
    .all({ onlyOf }) as unknown as { eventId: string; id: string }[]
  return { characters: group(characters), chapters: group(chapters), places: group(places) }
}

function group(rows: { eventId: string; id: string }[]): Map<string, string[]> {
  const byEvent = new Map<string, string[]>()
  for (const { eventId, id } of rows) byEvent.set(eventId, [...(byEvent.get(eventId) ?? []), id])
  return byEvent
}

function withLinks(row: EventRow, links: Links): TimelineEvent {
  return {
    ...row,
    characterIds: links.characters.get(row.id) ?? [],
    chapterIds: links.chapters.get(row.id) ?? [],
    placeIds: links.places.get(row.id) ?? []
  }
}

/** Dos ids pedidos, os que são personagens fora da lixeira. */
export function activeCharacterIds(db: DatabaseSync, ids: string[]): Set<string> {
  const check = db.prepare('SELECT 1 FROM character WHERE id = ? AND deleted_at IS NULL')
  return new Set(ids.filter((id) => check.get(id) !== undefined))
}

/** Dos ids pedidos, os que são capítulos fora da lixeira. */
export function activeChapterIds(db: DatabaseSync, ids: string[]): Set<string> {
  const check = db.prepare("SELECT 1 FROM manuscript_item WHERE id = ? AND kind = 'chapter' AND deleted_at IS NULL")
  return new Set(ids.filter((id) => check.get(id) !== undefined))
}

/** Dos ids pedidos, os que são eventos fora da lixeira. */
export function activeEventIds(db: DatabaseSync, ids: string[]): Set<string> {
  const check = db.prepare('SELECT 1 FROM timeline_event WHERE id = ? AND deleted_at IS NULL')
  return new Set(ids.filter((id) => check.get(id) !== undefined))
}

/** Dos ids pedidos, os que são lugares fora da lixeira. */
export function activePlaceIds(db: DatabaseSync, ids: string[]): Set<string> {
  const check = db.prepare('SELECT 1 FROM place WHERE id = ? AND deleted_at IS NULL')
  return new Set(ids.filter((id) => check.get(id) !== undefined))
}

/**
 * Troca as ligações de um evento pelas da lista, na ordem dela. As ligações com quem
 * está na lixeira ficam (a tela não as vê; voltam junto com o personagem ou capítulo).
 */
export function setEventLinks(db: DatabaseSync, id: string, links: EventLinkIds): void {
  const { characterIds, chapterIds, placeIds } = links
  db.prepare(
    `DELETE FROM event_character WHERE event_id = ?
     AND character_id IN (SELECT id FROM character WHERE deleted_at IS NULL)`
  ).run(id)
  db.prepare(
    `DELETE FROM event_chapter WHERE event_id = ?
     AND chapter_id IN (SELECT id FROM manuscript_item WHERE deleted_at IS NULL)`
  ).run(id)
  const addCharacter = db.prepare(
    'INSERT OR IGNORE INTO event_character (event_id, character_id, position) VALUES (:id, :other, :position)'
  )
  characterIds.forEach((other, position) => addCharacter.run({ id, other, position }))
  const addChapter = db.prepare(
    'INSERT OR IGNORE INTO event_chapter (event_id, chapter_id, position) VALUES (:id, :other, :position)'
  )
  chapterIds.forEach((other, position) => addChapter.run({ id, other, position }))
  db.prepare(
    `DELETE FROM event_place WHERE event_id = ?
     AND place_id IN (SELECT id FROM place WHERE deleted_at IS NULL)`
  ).run(id)
  const addPlace = db.prepare(
    'INSERT OR IGNORE INTO event_place (event_id, place_id, position) VALUES (:id, :other, :position)'
  )
  placeIds.forEach((other, position) => addPlace.run({ id, other, position }))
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
    .run({
      id,
      title: input.title,
      year: input.year,
      when: input.when,
      notes: input.notes,
      position,
      now: now.toISOString()
    })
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

/** A palavra do ano do livro ('' = "Ano"). */
export function getYearWord(db: DatabaseSync): string {
  const row = db.prepare('SELECT year_word AS word FROM timeline_settings WHERE id = 1').get() as
    | { word: string }
    | undefined
  return row?.word ?? ''
}

export function setYearWordRow(db: DatabaseSync, word: string): void {
  db.prepare('UPDATE timeline_settings SET year_word = ? WHERE id = 1').run(word)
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
