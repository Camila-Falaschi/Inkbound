import type { DatabaseSync } from 'node:sqlite'
import type { VersionReason } from '../../shared/manuscript'

// SQL da tabela text_version (histórico de versões). Sem regras: quem decide
// quando guardar uma versão é o manuscript-service.

export interface VersionRow {
  id: number
  item_id: string
  language: string
  body: string
  word_count: number
  name: string
  reason: VersionReason
  created_at: string
}

/** Versão sem o texto (para listas). */
export type VersionInfoRow = Omit<VersionRow, 'body'>

export function insertVersion(
  db: DatabaseSync,
  version: {
    itemId: string
    language: string
    body: string
    wordCount: number
    name: string
    reason: VersionReason
    createdAt: string
  }
): number {
  const result = db
    .prepare(
      `INSERT INTO text_version (item_id, language, body, word_count, name, reason, created_at)
       VALUES (:itemId, :language, :body, :wordCount, :name, :reason, :createdAt)`
    )
    .run(version)
  return Number(result.lastInsertRowid)
}

/** A versão mais recente de um texto (com o texto), ou null. */
export function latestVersion(db: DatabaseSync, itemId: string, language: string): VersionRow | null {
  const row = db
    .prepare(
      `SELECT * FROM text_version WHERE item_id = ? AND language = ?
       ORDER BY created_at DESC, id DESC LIMIT 1`
    )
    .get(itemId, language) as VersionRow | undefined
  return row ?? null
}

/** Todas as versões de um texto, da mais recente para a mais antiga (sem o texto). */
export function listVersions(db: DatabaseSync, itemId: string, language: string): VersionInfoRow[] {
  return db
    .prepare(
      `SELECT id, item_id, language, word_count, name, reason, created_at FROM text_version
       WHERE item_id = ? AND language = ?
       ORDER BY created_at DESC, id DESC`
    )
    .all(itemId, language) as unknown as VersionInfoRow[]
}

export function getVersion(db: DatabaseSync, id: number): VersionRow | null {
  const row = db.prepare('SELECT * FROM text_version WHERE id = ?').get(id) as VersionRow | undefined
  return row ?? null
}
