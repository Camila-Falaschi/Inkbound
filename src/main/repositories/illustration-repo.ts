import type { DatabaseSync } from 'node:sqlite'
import type { Language } from '../../shared/book'
import type { Illustration, IllustrationDisplay, IllustrationInput } from '../../shared/illustrations'

// SQL das tabelas illustration e illustration_caption (migração 018). Sem regras: quem
// decide o que pode é o illustration-service.

interface IllustrationRow {
  id: string
  name: string
  display: IllustrationDisplay
  afterId: string | null
  position: number
  thumb: Uint8Array
  imageType: string
  width: number
  height: number
  createdAt: string
  updatedAt: string
}

const COLUMNS = `id, name, display, after_id AS afterId, position, thumb, image_type AS imageType, width, height,
  created_at AS createdAt, updated_at AS updatedAt`

/** As ilustrações (fora da lixeira), por lugar e posição. */
export function listIllustrationRows(db: DatabaseSync): Illustration[] {
  const rows = db
    .prepare(`SELECT ${COLUMNS} FROM illustration WHERE deleted_at IS NULL ORDER BY position, created_at, rowid`)
    .all() as unknown as IllustrationRow[]
  const captions = captionsOf(db, null)
  return rows.map((row) => toIllustration(row, captions.get(row.id) ?? {}))
}

/** Uma ilustração fora da lixeira, ou null. */
export function getIllustrationRow(db: DatabaseSync, id: string): Illustration | null {
  const row = db.prepare(`SELECT ${COLUMNS} FROM illustration WHERE id = ? AND deleted_at IS NULL`).get(id) as
    | IllustrationRow
    | undefined
  return row ? toIllustration(row, captionsOf(db, id).get(id) ?? {}) : null
}

/** A imagem inteira de uma ilustração (para o manuscrito, D8b), ou null. */
export function getIllustrationImage(db: DatabaseSync, id: string): { data: Uint8Array; type: string } | null {
  const row = db
    .prepare('SELECT image AS data, image_type AS type FROM illustration WHERE id = ? AND deleted_at IS NULL')
    .get(id) as { data: Uint8Array; type: string } | undefined
  return row ?? null
}

function captionsOf(db: DatabaseSync, onlyOf: string | null): Map<string, Partial<Record<Language, string>>> {
  const rows = db
    .prepare(
      `SELECT illustration_id AS id, language, caption FROM illustration_caption
       WHERE :onlyOf IS NULL OR illustration_id = :onlyOf`
    )
    .all({ onlyOf }) as unknown as { id: string; language: Language; caption: string }[]
  const byId = new Map<string, Partial<Record<Language, string>>>()
  for (const { id, language, caption } of rows) byId.set(id, { ...byId.get(id), [language]: caption })
  return byId
}

/** A próxima posição num lugar (depois da última ilustração dele). */
export function nextIllustrationPosition(db: DatabaseSync, afterId: string | null): number {
  const row = db
    .prepare('SELECT MAX(position) AS last FROM illustration WHERE after_id IS ? AND deleted_at IS NULL')
    .get(afterId) as { last: number | null }
  return (row.last ?? -1) + 1
}

export function insertIllustration(
  db: DatabaseSync,
  values: {
    id: string
    name: string
    image: { data: Uint8Array; type: string; width: number; height: number }
    thumb: Uint8Array
    position: number
  },
  now: Date
): void {
  db.prepare(
    `INSERT INTO illustration (id, name, image, image_type, thumb, width, height, after_id, position, created_at, updated_at)
     VALUES (:id, :name, :image, :type, :thumb, :width, :height, NULL, :position, :now, :now)`
  ).run({
    id: values.id,
    name: values.name,
    image: values.image.data,
    type: values.image.type,
    thumb: values.thumb,
    width: values.image.width,
    height: values.image.height,
    position: values.position,
    now: now.toISOString()
  })
}

/** Grava o que o painel mandou (e a posição, que muda quando o lugar muda). Devolve se achou. */
export function updateIllustration(
  db: DatabaseSync,
  id: string,
  input: IllustrationInput,
  position: number,
  now: Date
): boolean {
  const result = db
    .prepare(
      `UPDATE illustration SET name = :name, display = :display, after_id = :afterId, position = :position,
       updated_at = :now WHERE id = :id AND deleted_at IS NULL`
    )
    .run({ id, name: input.name, display: input.display, afterId: input.afterId, position, now: now.toISOString() })
  return Number(result.changes) > 0
}

/** Troca as legendas pelas mandadas (uma por idioma). */
export function setIllustrationCaptions(db: DatabaseSync, id: string, captions: Partial<Record<Language, string>>): void {
  db.prepare('DELETE FROM illustration_caption WHERE illustration_id = ?').run(id)
  const insert = db.prepare(
    'INSERT INTO illustration_caption (illustration_id, language, caption) VALUES (:id, :language, :caption)'
  )
  for (const [language, caption] of Object.entries(captions)) insert.run({ id, language, caption: caption ?? '' })
}

/** Os ids das ilustrações de um lugar (fora da lixeira), na ordem de agora. */
export function illustrationIdsAt(db: DatabaseSync, afterId: string | null): string[] {
  return (
    db
      .prepare(
        'SELECT id FROM illustration WHERE after_id IS ? AND deleted_at IS NULL ORDER BY position, created_at, rowid'
      )
      .all(afterId) as unknown as { id: string }[]
  ).map((row) => row.id)
}

/** Grava a ordem: cada id recebe a sua posição na lista (0, 1, 2...). */
export function setIllustrationPositions(db: DatabaseSync, ids: string[], now: Date): void {
  const update = db.prepare('UPDATE illustration SET position = :position, updated_at = :now WHERE id = :id')
  ids.forEach((id, position) => update.run({ id, position, now: now.toISOString() }))
}

export function markIllustrationDeleted(db: DatabaseSync, id: string, deletedAt: string): boolean {
  const result = db
    .prepare('UPDATE illustration SET deleted_at = :deletedAt, updated_at = :deletedAt WHERE id = :id AND deleted_at IS NULL')
    .run({ id, deletedAt })
  return Number(result.changes) > 0
}

/** Tira da lixeira, se a data da exclusão for a mesma (o Desfazer daquela exclusão). */
export function undeleteIllustration(db: DatabaseSync, id: string, deletedAt: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE illustration SET deleted_at = NULL, updated_at = :now WHERE id = :id AND deleted_at = :deletedAt')
    .run({ id, deletedAt, now: now.toISOString() })
  return Number(result.changes) > 0
}

function toIllustration(row: IllustrationRow, captions: Partial<Record<Language, string>>): Illustration {
  return {
    id: row.id,
    name: row.name,
    display: row.display,
    afterId: row.afterId,
    position: row.position,
    captions,
    thumb: `data:${row.imageType};base64,${Buffer.from(row.thumb).toString('base64')}`,
    width: row.width,
    height: row.height,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}
