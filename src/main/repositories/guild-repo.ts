import type { DatabaseSync } from 'node:sqlite'
import {
  isPennantColor,
  type GuildFlags,
  type GuildName,
  type GuildNameInput,
  type GuildPennants,
  type NameOrigin,
  type PennantColor
} from '../../shared/guild'

// SQL da Guild (migrações 011 e 012 da biblioteca). Sem regras: quem decide é o guild-service.

/** Um nome como está no banco: sem os livros onde ele já aparece, que o serviço calcula. */
export type StoredName = Omit<GuildName, 'uses'>

export function countGuildNames(db: DatabaseSync): number {
  const row = db.prepare('SELECT count(*) AS total FROM guild_name WHERE deleted_at IS NULL').get() as { total: number }
  return row.total
}

/** Os nomes fora da lixeira, na ordem do registro, com as origens. */
export function listGuildNames(db: DatabaseSync): StoredName[] {
  const rows = db
    .prepare('SELECT id, number, name, variations, note FROM guild_name WHERE deleted_at IS NULL ORDER BY number')
    .all() as unknown as { id: string; number: number; name: string; variations: string; note: string }[]
  const origins = new Map<string, NameOrigin[]>()
  const originRows = db
    .prepare('SELECT name_id AS nameId, origin, meaning, link FROM guild_origin ORDER BY name_id, position')
    .all() as unknown as (NameOrigin & { nameId: string })[]
  for (const { nameId, origin, meaning, link } of originRows) {
    const list = origins.get(nameId) ?? []
    list.push({ origin, meaning, link })
    origins.set(nameId, list)
  }
  return rows.map((row) => ({
    ...row,
    variations: JSON.parse(row.variations) as string[],
    origins: origins.get(row.id) ?? []
  }))
}

export function insertGuildName(db: DatabaseSync, id: string, input: GuildNameInput, now: Date): number {
  const result = db
    .prepare(
      `INSERT INTO guild_name (id, name, variations, note, created_at, updated_at)
       VALUES (:id, :name, :variations, :note, :now, :now)`
    )
    .run({ id, name: input.name, variations: JSON.stringify(input.variations), note: input.note, now: now.toISOString() })
  setOrigins(db, id, input.origins)
  return Number(result.lastInsertRowid)
}

/** Devolve se achou o nome (fora da lixeira). */
export function updateGuildName(db: DatabaseSync, id: string, input: GuildNameInput, now: Date): boolean {
  const result = db
    .prepare(
      `UPDATE guild_name SET name = :name, variations = :variations, note = :note, updated_at = :now
       WHERE id = :id AND deleted_at IS NULL`
    )
    .run({ id, name: input.name, variations: JSON.stringify(input.variations), note: input.note, now: now.toISOString() })
  if (Number(result.changes) === 0) return false
  setOrigins(db, id, input.origins)
  return true
}

function setOrigins(db: DatabaseSync, id: string, origins: readonly NameOrigin[]): void {
  db.prepare('DELETE FROM guild_origin WHERE name_id = ?').run(id)
  const insert = db.prepare('INSERT INTO guild_origin (name_id, position, origin, meaning, link) VALUES (?, ?, ?, ?, ?)')
  origins.forEach(({ origin, meaning, link }, position) => insert.run(id, position, origin, meaning, link))
}

export function markGuildNameDeleted(db: DatabaseSync, id: string, deletedAt: string): boolean {
  const result = db
    .prepare('UPDATE guild_name SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL')
    .run(deletedAt, id)
  return Number(result.changes) > 0
}

export function undeleteGuildName(db: DatabaseSync, id: string, deletedAt: string): boolean {
  const result = db
    .prepare('UPDATE guild_name SET deleted_at = NULL WHERE id = ? AND deleted_at = ?')
    .run(id, deletedAt)
  return Number(result.changes) > 0
}

export function listGuildFlags(db: DatabaseSync): GuildFlags {
  const rows = db.prepare('SELECT origin_key AS key, flag FROM guild_flag').all() as unknown as {
    key: string
    flag: string
  }[]
  return Object.fromEntries(rows.map(({ key, flag }) => [key, flag]))
}

/** Guarda a bandeira de uma origem. null = volta à que o app sugere. */
export function setGuildFlagRow(db: DatabaseSync, key: string, flag: string | null): void {
  if (flag === null) {
    db.prepare('DELETE FROM guild_flag WHERE origin_key = ?').run(key)
    return
  }
  db.prepare(
    'INSERT INTO guild_flag (origin_key, flag) VALUES (?, ?) ON CONFLICT (origin_key) DO UPDATE SET flag = excluded.flag'
  ).run(key, flag)
}

/** As cores das flâmulas. Uma cor que esta versão do app não conhece é ignorada. */
export function listGuildPennants(db: DatabaseSync): GuildPennants {
  const rows = db.prepare('SELECT origin_key AS key, color FROM guild_pennant').all() as unknown as {
    key: string
    color: string
  }[]
  const pennants: GuildPennants = {}
  for (const { key, color } of rows) if (isPennantColor(color)) pennants[key] = color
  return pennants
}

export function setGuildPennantRow(db: DatabaseSync, key: string, color: PennantColor): void {
  db.prepare(
    'INSERT INTO guild_pennant (origin_key, color) VALUES (?, ?) ON CONFLICT (origin_key) DO UPDATE SET color = excluded.color'
  ).run(key, color)
}

export function clearGuildPennants(db: DatabaseSync): void {
  db.exec('DELETE FROM guild_pennant')
}
