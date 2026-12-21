import type { DatabaseSync } from 'node:sqlite'
import { COVER_SIDES, type CoverImages, type CoverSide } from '../../shared/book'
import { touchBook } from '../repositories/book-repo'
import {
  getCoverThumbs,
  markCoverImageRemoved,
  putCoverImage,
  unmarkCoverImageRemoved,
  type StoredCoverImage
} from '../repositories/cover-image-repo'
import { transaction } from '../storage/database'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'

// A imagem de capa e a de contracapa (ajuste 24; ver a migração 022). A imagem chega já
// reduzida (ver main/cover-image.ts); aqui ficam as regras: qual lado, o tipo e o tamanho,
// tirar com Desfazer. Mexer na capa conta como edição do livro ("Editado agora").

const IMAGE_TYPES = ['image/jpeg', 'image/png']
/** A maior imagem aceita (já reduzida, ela fica bem abaixo disso). */
const MAX_IMAGE_BYTES = 20 * 1024 * 1024

/** O lado que chegou da tela, conferido. */
export function asCoverSide(value: unknown): CoverSide {
  const side = COVER_SIDES.find((option) => option === value)
  if (!side) throw new StructureError('Pedido inválido: lado da capa desconhecido.')
  return side
}

// --- Regras, com o livro já aberto -----------------------------------------------------

export function setCoverImage(db: DatabaseSync, side: CoverSide, stored: StoredCoverImage, now = new Date()): CoverImages {
  const { image, thumb } = stored
  if (!IMAGE_TYPES.includes(image.type)) throw new StructureError('Tipo de imagem não aceito.')
  if (image.data.length === 0 || image.data.length > MAX_IMAGE_BYTES) throw new StructureError('Imagem grande demais.')
  if (thumb.length === 0) throw new StructureError('Não foi possível ler essa imagem.')
  transaction(db, () => {
    putCoverImage(db, side, stored, now)
    touchBook(db, now)
  })
  return getCoverThumbs(db)
}

/** Tira a imagem de um lado. Devolve a data, que o Desfazer usa. */
export function removeCoverImage(
  db: DatabaseSync,
  side: CoverSide,
  now = new Date()
): { removedAt: string; images: CoverImages } {
  const removedAt = now.toISOString()
  transaction(db, () => {
    if (!markCoverImageRemoved(db, side, removedAt)) {
      throw new StructureError(side === 'front' ? 'O livro não tem imagem de capa.' : 'O livro não tem contracapa.')
    }
    touchBook(db, now)
  })
  return { removedAt, images: getCoverThumbs(db) }
}

/** Desfaz a retirada. Se ela já subiu outra imagem no lugar, não há o que desfazer. */
export function restoreCoverImage(db: DatabaseSync, side: CoverSide, removedAt: unknown, now = new Date()): CoverImages {
  if (typeof removedAt !== 'string' || removedAt === '') throw new StructureError('Pedido inválido: data da retirada.')
  transaction(db, () => {
    if (!unmarkCoverImageRemoved(db, side, removedAt)) {
      throw new StructureError('Não há mais o que desfazer: a imagem já foi trocada.')
    }
    touchBook(db, now)
  })
  return getCoverThumbs(db)
}

// --- Pelo nome da pasta (o que o IPC chama) ---------------------------------------------

export function setBookCoverImage(
  libraryDir: string,
  folderName: unknown,
  side: unknown,
  stored: StoredCoverImage
): CoverImages {
  const coverSide = asCoverSide(side)
  return withBook(libraryDir, folderName, (db) => setCoverImage(db, coverSide, stored))
}

export function removeBookCoverImage(
  libraryDir: string,
  folderName: unknown,
  side: unknown
): { removedAt: string; images: CoverImages } {
  const coverSide = asCoverSide(side)
  return withBook(libraryDir, folderName, (db) => removeCoverImage(db, coverSide))
}

export function restoreBookCoverImage(
  libraryDir: string,
  folderName: unknown,
  side: unknown,
  removedAt: unknown
): CoverImages {
  const coverSide = asCoverSide(side)
  return withBook(libraryDir, folderName, (db) => restoreCoverImage(db, coverSide, removedAt))
}
