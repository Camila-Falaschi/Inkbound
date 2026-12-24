import type { DatabaseSync } from 'node:sqlite'

// SQL da tabela seed_story (o conto de cada seed, ver a migração 005 da biblioteca).
// Sem regras: quem decide o que pode é o library-data-service.

export interface SeedStoryRow {
  seed_id: string
  language: string
  title: string
  /** O texto no formato do editor (JSON); null = ainda vazio. */
  body: string | null
  word_count: number
  created_at: string
  updated_at: string
}

export function getSeedStoryRow(db: DatabaseSync, seedId: string): SeedStoryRow | null {
  const row = db
    .prepare(
      `SELECT seed_id, language, title, body, word_count, created_at, updated_at
       FROM seed_story WHERE seed_id = ?`
    )
    .get(seedId) as SeedStoryRow | undefined
  return row ?? null
}

/** Quando o texto de um conto foi salvo por último (ISO 8601). Nenhum conto com texto: null. */
export function latestSeedStoryBodySavedAt(db: DatabaseSync): string | null {
  const row = db.prepare('SELECT MAX(updated_at) AS at FROM seed_story WHERE body IS NOT NULL').get() as
    | { at: string | null }
    | undefined
  return row?.at ?? null
}

/** Quando cada conto foi salvo por último (ISO 8601). */
export function seedStorySavedTimes(db: DatabaseSync): string[] {
  const rows = db.prepare('SELECT updated_at AS at FROM seed_story WHERE body IS NOT NULL').all() as { at: string }[]
  return rows.map((row) => row.at)
}

/** Cria o conto vazio da seed ("Pegue essa quest"). Se já existe, não muda nada (nem a data). */
export function insertSeedStory(db: DatabaseSync, seedId: string, now: Date): void {
  db.prepare(
    `INSERT INTO seed_story (seed_id, created_at, updated_at) VALUES (:seedId, :now, :now)
     ON CONFLICT (seed_id) DO NOTHING`
  ).run({ seedId, now: now.toISOString() })
}

// As funções abaixo devolvem se acharam o conto ("changes" = linhas mudadas).

export function updateSeedStoryText(
  db: DatabaseSync,
  seedId: string,
  body: string,
  wordCount: number,
  now: Date
): boolean {
  const result = db
    .prepare('UPDATE seed_story SET body = :body, word_count = :wordCount, updated_at = :now WHERE seed_id = :seedId')
    .run({ seedId, body, wordCount, now: now.toISOString() })
  return Number(result.changes) > 0
}

export function updateSeedStoryDetails(
  db: DatabaseSync,
  seedId: string,
  title: string,
  language: string,
  now: Date
): boolean {
  const result = db
    .prepare('UPDATE seed_story SET title = :title, language = :language, updated_at = :now WHERE seed_id = :seedId')
    .run({ seedId, title, language, now: now.toISOString() })
  return Number(result.changes) > 0
}

/** "Promover a livro": guarda em que livro (pasta) o conto foi parar. */
export function setSeedStoryBook(db: DatabaseSync, seedId: string, folderName: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE seed_story SET book_folder = :folderName, updated_at = :now WHERE seed_id = :seedId')
    .run({ seedId, folderName, now: now.toISOString() })
  return Number(result.changes) > 0
}
