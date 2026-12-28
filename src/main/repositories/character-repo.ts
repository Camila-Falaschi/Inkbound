import type { DatabaseSync } from 'node:sqlite'
import type {
  BookCharacter,
  CharacterField,
  CharacterInput,
  CharacterRelation,
  RelationInput
} from '../../shared/characters'

// SQL das tabelas character, character_field (migração 006), character_relation
// (migração 007) e character_alias (migração 008). Sem regras: quem decide o que pode
// é o character-service.

interface CharacterRow {
  id: string
  name: string
  role: string
  summary: string
  main: number
  notes: string
  createdAt: string
  updatedAt: string
  portrait: Uint8Array | null
  portraitType: string
}

const COLUMNS = `id, name, role, summary, main, notes, created_at AS createdAt, updated_at AS updatedAt,
  portrait, portrait_type AS portraitType`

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
  const aliases = new Map<string, string[]>()
  const aliasRows = db
    .prepare('SELECT character_id AS characterId, alias FROM character_alias ORDER BY character_id, position')
    .all() as unknown as { characterId: string; alias: string }[]
  for (const { characterId, alias } of aliasRows) aliases.set(characterId, [...(aliases.get(characterId) ?? []), alias])
  const relations = relationsByCharacter(db, null)
  return rows.map((row) =>
    toCharacter(row, fields.get(row.id) ?? [], aliases.get(row.id) ?? [], relations.get(row.id) ?? [])
  )
}

/** Só os nomes e os apelidos dos personagens com nome (para a Guild, que lê todos os livros). */
export function listCharacterNames(db: DatabaseSync): { id: string; name: string; aliases: string[] }[] {
  const rows = db
    .prepare(
      `SELECT id, name,
         (SELECT json_group_array(alias) FROM character_alias WHERE character_id = character.id) AS aliases
       FROM character WHERE deleted_at IS NULL AND trim(name) <> '' ORDER BY created_at, rowid`
    )
    .all() as unknown as { id: string; name: string; aliases: string }[]
  return rows.map((row) => ({ ...row, aliases: JSON.parse(row.aliases) as string[] }))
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
  const aliases = (
    db.prepare('SELECT alias FROM character_alias WHERE character_id = ? ORDER BY position').all(id) as unknown as {
      alias: string
    }[]
  ).map((row) => row.alias)
  return toCharacter(row, fields, aliases, relationsByCharacter(db, id).get(id) ?? [])
}

/** Troca a imagem do retrato (null = tira). Devolve se achou o personagem. */
export function setCharacterPortrait(
  db: DatabaseSync,
  id: string,
  image: { data: Uint8Array; type: string } | null,
  now: Date
): boolean {
  const result = db
    .prepare(
      `UPDATE character SET portrait = :data, portrait_type = :type, updated_at = :now
       WHERE id = :id AND deleted_at IS NULL`
    )
    .run({ id, data: image?.data ?? null, type: image?.type ?? '', now: now.toISOString() })
  return Number(result.changes) > 0
}

/** Troca os apelidos pelos da lista, na ordem dela. */
export function setCharacterAliases(db: DatabaseSync, id: string, aliases: string[]): void {
  db.prepare('DELETE FROM character_alias WHERE character_id = ?').run(id)
  const insert = db.prepare('INSERT INTO character_alias (character_id, position, alias) VALUES (:id, :position, :alias)')
  aliases.forEach((alias, position) => insert.run({ id, position, alias }))
}

// --- Relações ---------------------------------------------------------------------------

/**
 * As relações vistas de cada ficha: a relação Luna → Kael ("irmão" / "irmã") vira
 * "Kael · irmão" na Luna e "Luna · irmã" no Kael. Só as com os dois fora da lixeira.
 * onlyOf: só as de um personagem (null = todas).
 */
function relationsByCharacter(db: DatabaseSync, onlyOf: string | null): Map<string, CharacterRelation[]> {
  const rows = db
    .prepare(
      `SELECT relation.id, relation.from_id AS fromId, relation.to_id AS toId, relation.label,
              relation.back_label AS backLabel
       FROM character_relation relation
       JOIN character one ON one.id = relation.from_id AND one.deleted_at IS NULL
       JOIN character other ON other.id = relation.to_id AND other.deleted_at IS NULL
       WHERE :onlyOf IS NULL OR relation.from_id = :onlyOf OR relation.to_id = :onlyOf
       ORDER BY relation.created_at, relation.rowid`
    )
    .all({ onlyOf }) as unknown as (RelationInput & { id: string })[]
  const byCharacter = new Map<string, CharacterRelation[]>()
  const add = (characterId: string, relation: CharacterRelation) => {
    const list = byCharacter.get(characterId) ?? []
    list.push(relation)
    byCharacter.set(characterId, list)
  }
  for (const row of rows) {
    add(row.fromId, { id: row.id, otherId: row.toId, label: row.label })
    add(row.toId, { id: row.id, otherId: row.fromId, label: row.backLabel })
  }
  return byCharacter
}

/** A relação como está guardada, ou null. */
export function getRelation(db: DatabaseSync, id: string): RelationInput | null {
  const row = db
    .prepare(
      `SELECT from_id AS fromId, to_id AS toId, label, back_label AS backLabel
       FROM character_relation WHERE id = ?`
    )
    .get(id) as RelationInput | undefined
  return row ?? null
}

export function insertRelation(db: DatabaseSync, id: string, relation: RelationInput, now: Date): void {
  db.prepare(
    `INSERT INTO character_relation (id, from_id, to_id, label, back_label, created_at)
     VALUES (:id, :fromId, :toId, :label, :backLabel, :now)`
  ).run({ id, ...relation, now: now.toISOString() })
}

/** Apaga a relação (o Desfazer cria de novo, com o que estava guardado). Devolve se achou. */
export function deleteRelation(db: DatabaseSync, id: string): boolean {
  return Number(db.prepare('DELETE FROM character_relation WHERE id = ?').run(id).changes) > 0
}

export function insertCharacter(db: DatabaseSync, id: string, now: Date, name = ''): void {
  db.prepare('INSERT INTO character (id, name, created_at, updated_at) VALUES (:id, :name, :now, :now)').run({
    id,
    name,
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

function toCharacter(
  row: CharacterRow,
  fields: CharacterField[],
  aliases: string[],
  relations: CharacterRelation[]
): BookCharacter {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    summary: row.summary,
    aliases,
    main: row.main === 1,
    fields,
    notes: row.notes,
    relations,
    portrait: row.portrait && row.portraitType ? `data:${row.portraitType};base64,${Buffer.from(row.portrait).toString('base64')}` : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}
