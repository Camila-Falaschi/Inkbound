import type { DatabaseSync } from 'node:sqlite'
import type { BookComment, CommentKind } from '../../shared/comments'

// SQL da tabela comment (ver a migração 005). Sem regras: quem decide o que pode é
// o comment-service.

// Colunas do banco (snake_case) com os nomes que as telas usam (camelCase).
const COLUMNS = `id, item_id AS sceneId, language, kind, body, quote,
  created_at AS createdAt, updated_at AS updatedAt, resolved_at AS resolvedAt`

/** Os comentários de uma cena num idioma (fora da lixeira), na ordem em que foram feitos. */
export function listCommentsOf(db: DatabaseSync, sceneId: string, language: string): BookComment[] {
  return db
    .prepare(
      `SELECT ${COLUMNS} FROM comment
       WHERE item_id = ? AND language = ? AND deleted_at IS NULL
       ORDER BY created_at, rowid`
    )
    .all(sceneId, language) as unknown as BookComment[]
}

/** Um comentário fora da lixeira, ou null. */
export function getComment(db: DatabaseSync, id: string): BookComment | null {
  const row = db.prepare(`SELECT ${COLUMNS} FROM comment WHERE id = ? AND deleted_at IS NULL`).get(id)
  return (row as unknown as BookComment | undefined) ?? null
}

export interface CommentRow {
  id: string
  sceneId: string
  language: string
  kind: CommentKind
  body: string
  quote: string
}

export function insertComment(db: DatabaseSync, comment: CommentRow, now: Date): void {
  db.prepare(
    `INSERT INTO comment (id, item_id, language, kind, body, quote, created_at, updated_at)
     VALUES (:id, :sceneId, :language, :kind, :body, :quote, :now, :now)`
  ).run({ ...comment, now: now.toISOString() })
}

// As funções abaixo devolvem se acharam o comentário ("changes" = linhas mudadas).

export function updateComment(db: DatabaseSync, id: string, kind: CommentKind, body: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE comment SET kind = :kind, body = :body, updated_at = :now WHERE id = :id AND deleted_at IS NULL')
    .run({ id, kind, body, now: now.toISOString() })
  return Number(result.changes) > 0
}

/** Resolve (com a data) ou reabre (null) um comentário. */
export function setCommentResolved(db: DatabaseSync, id: string, resolvedAt: string | null, now: Date): boolean {
  const result = db
    .prepare('UPDATE comment SET resolved_at = :resolvedAt, updated_at = :now WHERE id = :id AND deleted_at IS NULL')
    .run({ id, resolvedAt, now: now.toISOString() })
  return Number(result.changes) > 0
}

export function markCommentDeleted(db: DatabaseSync, id: string, deletedAt: string): boolean {
  const result = db
    .prepare('UPDATE comment SET deleted_at = :deletedAt, updated_at = :deletedAt WHERE id = :id AND deleted_at IS NULL')
    .run({ id, deletedAt })
  return Number(result.changes) > 0
}

/** Tira da lixeira, se a data da exclusão for a mesma (o Desfazer daquela exclusão). */
export function undeleteComment(db: DatabaseSync, id: string, deletedAt: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE comment SET deleted_at = NULL, updated_at = :now WHERE id = :id AND deleted_at = :deletedAt')
    .run({ id, deletedAt, now: now.toISOString() })
  return Number(result.changes) > 0
}
