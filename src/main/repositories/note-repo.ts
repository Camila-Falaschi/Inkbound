import type { DatabaseSync } from 'node:sqlite'
import type { Note } from '../../shared/notes'

// SQL da tabela note (migração 014). Sem regras: quem decide o que pode é o note-service.

const COLUMNS = `id, body, created_at AS createdAt, updated_at AS updatedAt`

/** As notas do livro (fora da lixeira), as mais novas primeiro. */
export function listNoteRows(db: DatabaseSync): Note[] {
  return db
    .prepare(`SELECT ${COLUMNS} FROM note WHERE deleted_at IS NULL ORDER BY created_at DESC, rowid DESC`)
    .all() as unknown as Note[]
}

/** Uma nota fora da lixeira, ou null. */
export function getNoteRow(db: DatabaseSync, id: string): Note | null {
  const row = db.prepare(`SELECT ${COLUMNS} FROM note WHERE id = ? AND deleted_at IS NULL`).get(id) as Note | undefined
  return row ?? null
}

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
