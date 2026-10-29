import type { DatabaseSync } from 'node:sqlite'

// SQL da tabela brainstorm (uma linha só por livro, id = 1). Sem regras: quem
// decide o que pode é o brainstorm-service.

export interface BrainstormRow {
  /** O texto no formato do editor (JSON); null = ainda vazio. */
  body: string | null
  word_count: number
}

export function getBrainstormRow(db: DatabaseSync): BrainstormRow | null {
  const row = db.prepare('SELECT body, word_count FROM brainstorm WHERE id = 1').get() as BrainstormRow | undefined
  return row ?? null
}

/** Grava o texto. Se a linha não existir (não deveria: a migração cria), cria ("upsert"). */
export function saveBrainstormRow(db: DatabaseSync, body: string, wordCount: number, now: Date): void {
  db.prepare(
    `INSERT INTO brainstorm (id, body, word_count, updated_at) VALUES (1, :body, :wordCount, :now)
     ON CONFLICT (id) DO UPDATE SET body = :body, word_count = :wordCount, updated_at = :now`
  ).run({ body, wordCount, now: now.toISOString() })
}
