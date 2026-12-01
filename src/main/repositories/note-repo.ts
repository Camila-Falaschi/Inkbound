import type { DatabaseSync } from 'node:sqlite'
import type { Note, NoteLinkKind, NoteLinks } from '../../shared/notes'

// SQL da tabela note (migração 014) e das ligações note_chapter, note_character,
// note_event e note_place (015). Sem regras: quem decide o que pode é o note-service.

const COLUMNS = `id, body, created_at AS createdAt, updated_at AS updatedAt`

type NoteRow = Omit<Note, keyof NoteLinks>

// As quatro ligações funcionam igual; muda só a tabela, a coluna e de quem é o id.
// (Os nomes vêm daqui, nunca da tela: podem ir direto no SQL.)
const LINK_TABLES: Record<NoteLinkKind, { table: string; column: string; owner: string }> = {
  chapterIds: { table: 'note_chapter', column: 'chapter_id', owner: 'manuscript_item' },
  characterIds: { table: 'note_character', column: 'character_id', owner: 'character' },
  eventIds: { table: 'note_event', column: 'event_id', owner: 'timeline_event' },
  placeIds: { table: 'note_place', column: 'place_id', owner: 'place' }
}

const KINDS = Object.keys(LINK_TABLES) as NoteLinkKind[]

/** As notas do livro (fora da lixeira), as mais novas primeiro, com as ligações. */
export function listNoteRows(db: DatabaseSync): Note[] {
  const rows = db
    .prepare(`SELECT ${COLUMNS} FROM note WHERE deleted_at IS NULL ORDER BY created_at DESC, rowid DESC`)
    .all() as unknown as NoteRow[]
  const links = noteLinks(db, null)
  return rows.map((row) => withLinks(row, links))
}

/** Uma nota fora da lixeira, ou null. */
export function getNoteRow(db: DatabaseSync, id: string): Note | null {
  const row = db.prepare(`SELECT ${COLUMNS} FROM note WHERE id = ? AND deleted_at IS NULL`).get(id) as
    | NoteRow
    | undefined
  return row ? withLinks(row, noteLinks(db, id)) : null
}

// --- Ligações ---------------------------------------------------------------------------

type Links = Record<NoteLinkKind, Map<string, string[]>>

/**
 * As ligações com quem está fora da lixeira (onlyOf: só as de uma nota). Na mesma
 * posição (uma ligação que voltou da lixeira e uma salva depois), vem primeiro a mais
 * antiga (rowid).
 */
function noteLinks(db: DatabaseSync, onlyOf: string | null): Links {
  const links = {} as Links
  for (const kind of KINDS) {
    const { table, column, owner } = LINK_TABLES[kind]
    const rows = db
      .prepare(
        `SELECT link.note_id AS noteId, link.${column} AS id FROM ${table} link
         JOIN ${owner} other ON other.id = link.${column} AND other.deleted_at IS NULL
         WHERE :onlyOf IS NULL OR link.note_id = :onlyOf
         ORDER BY link.note_id, link.position, link.rowid`
      )
      .all({ onlyOf }) as unknown as { noteId: string; id: string }[]
    const byNote = new Map<string, string[]>()
    for (const { noteId, id } of rows) byNote.set(noteId, [...(byNote.get(noteId) ?? []), id])
    links[kind] = byNote
  }
  return links
}

function withLinks(row: NoteRow, links: Links): Note {
  return {
    ...row,
    chapterIds: links.chapterIds.get(row.id) ?? [],
    characterIds: links.characterIds.get(row.id) ?? [],
    eventIds: links.eventIds.get(row.id) ?? [],
    placeIds: links.placeIds.get(row.id) ?? []
  }
}

/**
 * Troca as ligações de uma nota pelas da lista, na ordem dela. As ligações com quem
 * está na lixeira ficam (a tela não as vê; voltam junto com o ligado).
 */
export function setNoteLinks(db: DatabaseSync, id: string, links: NoteLinks): void {
  for (const kind of KINDS) {
    const { table, column, owner } = LINK_TABLES[kind]
    db.prepare(
      `DELETE FROM ${table} WHERE note_id = ? AND ${column} IN (SELECT id FROM ${owner} WHERE deleted_at IS NULL)`
    ).run(id)
    const insert = db.prepare(
      `INSERT OR IGNORE INTO ${table} (note_id, ${column}, position) VALUES (:id, :other, :position)`
    )
    links[kind].forEach((other, position) => insert.run({ id, other, position }))
  }
}

// --- A nota -----------------------------------------------------------------------------

export function insertNote(db: DatabaseSync, id: string, now: Date): void {
  db.prepare('INSERT INTO note (id, created_at, updated_at) VALUES (:id, :now, :now)').run({ id, now: now.toISOString() })
}

/** Grava o texto. Devolve se achou a nota. */
export function updateNote(db: DatabaseSync, id: string, body: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE note SET body = :body, updated_at = :now WHERE id = :id AND deleted_at IS NULL')
    .run({ id, body, now: now.toISOString() })
  return Number(result.changes) > 0
}

export function markNoteDeleted(db: DatabaseSync, id: string, deletedAt: string): boolean {
  const result = db
    .prepare('UPDATE note SET deleted_at = :deletedAt, updated_at = :deletedAt WHERE id = :id AND deleted_at IS NULL')
    .run({ id, deletedAt })
  return Number(result.changes) > 0
}

/** Tira da lixeira, se a data da exclusão for a mesma (o Desfazer daquela exclusão). */
export function undeleteNote(db: DatabaseSync, id: string, deletedAt: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE note SET deleted_at = NULL, updated_at = :now WHERE id = :id AND deleted_at = :deletedAt')
    .run({ id, deletedAt, now: now.toISOString() })
  return Number(result.changes) > 0
}
