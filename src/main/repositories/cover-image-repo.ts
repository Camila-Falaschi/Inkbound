import type { DatabaseSync } from 'node:sqlite'
import type { CoverImages, CoverSide } from '../../shared/book'

// SQL da tabela cover_image (migração 022): a imagem de capa e a de contracapa. Sem regras:
// quem decide o que pode é o cover-image-service.

/** A imagem pronta para guardar (já reduzida pelo main/cover-image.ts). */
export interface StoredCoverImage {
  image: { data: Uint8Array; type: string; width: number; height: number }
  thumb: Uint8Array
}

/** As versões das telas (as imagens que ela não tirou), como data URLs. */
export function getCoverThumbs(db: DatabaseSync): CoverImages {
  const rows = db
    .prepare('SELECT side, thumb, image_type AS type FROM cover_image WHERE removed_at IS NULL')
    .all() as unknown as { side: CoverSide; thumb: Uint8Array; type: string }[]
  const images: CoverImages = {}
  for (const { side, thumb, type } of rows) images[side] = toDataUrl(thumb, type)
  return images
}

/** Só a capa, para a estante (a contracapa não aparece lá). */
export function getFrontCoverThumb(db: DatabaseSync): string | undefined {
  const row = db
    .prepare("SELECT thumb, image_type AS type FROM cover_image WHERE side = 'front' AND removed_at IS NULL")
    .get() as { thumb: Uint8Array; type: string } | undefined
  return row ? toDataUrl(row.thumb, row.type) : undefined
}

/** A imagem inteira de um lado (para o PDF e a cópia para ler), ou null. */
export function getCoverImage(db: DatabaseSync, side: CoverSide): { data: Uint8Array; type: string } | null {
  const row = db
    .prepare('SELECT image AS data, image_type AS type FROM cover_image WHERE side = ? AND removed_at IS NULL')
    .get(side) as { data: Uint8Array; type: string } | undefined
  return row ?? null
}

/** Põe a imagem de um lado; se já havia uma (mesmo tirada), ela é trocada. */
export function putCoverImage(db: DatabaseSync, side: CoverSide, stored: StoredCoverImage, now: Date): void {
  db.prepare(
    `INSERT INTO cover_image (side, image, image_type, thumb, width, height, updated_at, removed_at)
     VALUES (:side, :image, :type, :thumb, :width, :height, :now, NULL)
     ON CONFLICT (side) DO UPDATE SET
       image = excluded.image, image_type = excluded.image_type, thumb = excluded.thumb,
       width = excluded.width, height = excluded.height, updated_at = excluded.updated_at, removed_at = NULL`
  ).run({
    side,
    image: stored.image.data,
    type: stored.image.type,
    thumb: stored.thumb,
    width: stored.image.width,
    height: stored.image.height,
    now: now.toISOString()
  })
}

/** Marca a imagem de um lado como tirada. Devolve se havia uma para tirar. */
export function markCoverImageRemoved(db: DatabaseSync, side: CoverSide, removedAt: string): boolean {
  const result = db
    .prepare('UPDATE cover_image SET removed_at = ? WHERE side = ? AND removed_at IS NULL')
    .run(removedAt, side)
  return Number(result.changes) > 0
}

/** Desfaz a retirada (só a daquela vez: a data tem de ser a mesma). Devolve se deu certo. */
export function unmarkCoverImageRemoved(db: DatabaseSync, side: CoverSide, removedAt: string): boolean {
  const result = db
    .prepare('UPDATE cover_image SET removed_at = NULL WHERE side = ? AND removed_at = ?')
    .run(side, removedAt)
  return Number(result.changes) > 0
}

function toDataUrl(data: Uint8Array, type: string): string {
  return `data:${type};base64,${Buffer.from(data).toString('base64')}`
}
