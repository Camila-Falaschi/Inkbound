import type { DatabaseSync } from 'node:sqlite'
import type { Place, PlaceField, PlaceInput } from '../../shared/places'

// SQL das tabelas place e place_field (migração 012). Sem regras: quem decide o que
// pode é o place-service.

interface PlaceRow {
  id: string
  name: string
  kind: string
  notes: string
  createdAt: string
  updatedAt: string
}

const COLUMNS = `id, name, kind, notes, created_at AS createdAt, updated_at AS updatedAt`

/** Os lugares do livro (fora da lixeira), com as informações, na ordem em que foram criados. */
export function listPlaceRows(db: DatabaseSync): Place[] {
  const rows = db
    .prepare(`SELECT ${COLUMNS} FROM place WHERE deleted_at IS NULL ORDER BY created_at, rowid`)
    .all() as unknown as PlaceRow[]
  const fields = new Map<string, PlaceField[]>()
  const fieldRows = db
    .prepare(
      `SELECT field.place_id AS placeId, field.label, field.value FROM place_field field
       JOIN place ON place.id = field.place_id AND place.deleted_at IS NULL
       ORDER BY field.place_id, field.position`
    )
    .all() as unknown as { placeId: string; label: string; value: string }[]
  for (const { placeId, label, value } of fieldRows) {
    fields.set(placeId, [...(fields.get(placeId) ?? []), { label, value }])
  }
  return rows.map((row) => toPlace(row, fields.get(row.id) ?? []))
}

/** Um lugar fora da lixeira, ou null. */
export function getPlaceRow(db: DatabaseSync, id: string): Place | null {
  const row = db.prepare(`SELECT ${COLUMNS} FROM place WHERE id = ? AND deleted_at IS NULL`).get(id) as
    | PlaceRow
    | undefined
  if (!row) return null
  const fields = db
    .prepare('SELECT label, value FROM place_field WHERE place_id = ? ORDER BY position')
    .all(id) as unknown as PlaceField[]
  return toPlace(row, fields)
}

export function insertPlace(db: DatabaseSync, id: string, now: Date): void {
  db.prepare('INSERT INTO place (id, created_at, updated_at) VALUES (:id, :now, :now)').run({
    id,
    now: now.toISOString()
  })
}

/** Grava o que a ficha mandou. Devolve se achou o lugar. */
export function updatePlace(db: DatabaseSync, id: string, input: PlaceInput, now: Date): boolean {
  const result = db
    .prepare(
      `UPDATE place SET name = :name, kind = :kind, notes = :notes, updated_at = :now
       WHERE id = :id AND deleted_at IS NULL`
    )
    .run({ id, name: input.name, kind: input.kind, notes: input.notes, now: now.toISOString() })
  return Number(result.changes) > 0
}

/** Troca as informações pelas da lista, na ordem dela. */
export function setPlaceFields(db: DatabaseSync, id: string, fields: PlaceField[]): void {
  db.prepare('DELETE FROM place_field WHERE place_id = ?').run(id)
  const insert = db.prepare(
    'INSERT INTO place_field (place_id, position, label, value) VALUES (:id, :position, :label, :value)'
  )
  fields.forEach((field, position) => insert.run({ id, position, label: field.label, value: field.value }))
}

export function markPlaceDeleted(db: DatabaseSync, id: string, deletedAt: string): boolean {
  const result = db
    .prepare('UPDATE place SET deleted_at = :deletedAt, updated_at = :deletedAt WHERE id = :id AND deleted_at IS NULL')
    .run({ id, deletedAt })
  return Number(result.changes) > 0
}

/** Tira da lixeira, se a data da exclusão for a mesma (o Desfazer daquela exclusão). */
export function undeletePlace(db: DatabaseSync, id: string, deletedAt: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE place SET deleted_at = NULL, updated_at = :now WHERE id = :id AND deleted_at = :deletedAt')
    .run({ id, deletedAt, now: now.toISOString() })
  return Number(result.changes) > 0
}

function toPlace(row: PlaceRow, fields: PlaceField[]): Place {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    fields,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}
