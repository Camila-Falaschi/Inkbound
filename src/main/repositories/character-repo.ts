import type { DatabaseSync } from 'node:sqlite'
import type { BookCharacter, CharacterField, CharacterInput } from '../../shared/characters'

// SQL das tabelas character e character_field (ver a migração 006). Sem regras: quem
// decide o que pode é o character-service.

interface CharacterRow {
  id: string
  name: string
  role: string
  summary: string
  main: number
  notes: string
  createdAt: string
  updatedAt: string
}

const COLUMNS = `id, name, role, summary, main, notes, created_at AS createdAt, updated_at AS updatedAt`

/** Os personagens do livro (fora da lixeira), com as informações básicas, na ordem em que foram criados. */
export function listCharacterRows(db: DatabaseSync): BookCharacter[] {
  const rows = db
    .prepare(`SELECT ${COLUMNS} FROM character WHERE deleted_at IS NULL ORDER BY created_at, rowid`)
    .all() as unknown as CharacterRow[]
  const fields = new Map<string, CharacterField[]>()
  const fieldRows = db
    .prepare(
      `SELECT field.character_id AS characterId, field.label, field.value FROM character_field field
       JOIN character ON character.id = field.character_id AND character.deleted_at IS NULL
       ORDER BY field.character_id, field.position`
    )
    .all() as unknown as { characterId: string; label: string; value: string }[]
  for (const { characterId, label, value } of fieldRows) {
    const list = fields.get(characterId) ?? []
    list.push({ label, value })
    fields.set(characterId, list)
  }
  return rows.map((row) => toCharacter(row, fields.get(row.id) ?? []))
}

/** Um personagem fora da lixeira, ou null. */
export function getCharacterRow(db: DatabaseSync, id: string): BookCharacter | null {
  const row = db.prepare(`SELECT ${COLUMNS} FROM character WHERE id = ? AND deleted_at IS NULL`).get(id) as
    | CharacterRow
    | undefined
  if (!row) return null
  const fields = db
    .prepare('SELECT label, value FROM character_field WHERE character_id = ? ORDER BY position')
    .all(id) as unknown as CharacterField[]
  return toCharacter(row, fields)
}

export function insertCharacter(db: DatabaseSync, id: string, now: Date): void {
  db.prepare('INSERT INTO character (id, created_at, updated_at) VALUES (:id, :now, :now)').run({
    id,
    now: now.toISOString()
  })
}

/** Grava o que a ficha mandou. Devolve se achou o personagem. */
export function updateCharacter(db: DatabaseSync, id: string, input: CharacterInput, now: Date): boolean {
  const result = db
    .prepare(
      `UPDATE character
       SET name = :name, role = :role, summary = :summary, main = :main, notes = :notes, updated_at = :now
       WHERE id = :id AND deleted_at IS NULL`
    )
    .run({
      id,
      name: input.name,
      role: input.role,
      summary: input.summary,
      main: input.main ? 1 : 0,
      notes: input.notes,
      now: now.toISOString()
    })
  return Number(result.changes) > 0
}

/** Troca as informações básicas pelas da lista, na ordem dela. */
export function setCharacterFields(db: DatabaseSync, id: string, fields: CharacterField[]): void {
  db.prepare('DELETE FROM character_field WHERE character_id = ?').run(id)
  const insert = db.prepare(
    'INSERT INTO character_field (character_id, position, label, value) VALUES (:id, :position, :label, :value)'
  )
  fields.forEach((field, position) => insert.run({ id, position, label: field.label, value: field.value }))
}

export function markCharacterDeleted(db: DatabaseSync, id: string, deletedAt: string): boolean {
  const result = db
    .prepare('UPDATE character SET deleted_at = :deletedAt, updated_at = :deletedAt WHERE id = :id AND deleted_at IS NULL')
    .run({ id, deletedAt })
  return Number(result.changes) > 0
}

/** Tira da lixeira, se a data da exclusão for a mesma (o Desfazer daquela exclusão). */
export function undeleteCharacter(db: DatabaseSync, id: string, deletedAt: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE character SET deleted_at = NULL, updated_at = :now WHERE id = :id AND deleted_at = :deletedAt')
    .run({ id, deletedAt, now: now.toISOString() })
  return Number(result.changes) > 0
}

function toCharacter(row: CharacterRow, fields: CharacterField[]): BookCharacter {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    summary: row.summary,
    main: row.main === 1,
    fields,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}
