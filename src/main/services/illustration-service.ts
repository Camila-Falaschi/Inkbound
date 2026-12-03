import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Language } from '../../shared/book'
import { ILLUSTRATION_DISPLAYS, type Illustration, type IllustrationInput } from '../../shared/illustrations'
import { touchBook } from '../repositories/book-repo'
import {
  getIllustrationImage,
  getIllustrationRow,
  illustrationIdsAt,
  insertIllustration,
  listIllustrationRows,
  markIllustrationDeleted,
  nextIllustrationPosition,
  setIllustrationCaptions,
  setIllustrationPositions,
  undeleteIllustration,
  updateIllustration
} from '../repositories/illustration-repo'
import { getItem } from '../repositories/manuscript-repo'
import { transaction } from '../storage/database'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'
import { asRecordId, oneLine } from './text-input'

// Ilustrações do livro (etapa D8a; ver a migração 018 e shared/illustrations.ts). A
// imagem chega já reduzida (ver illustration-image.ts); aqui ficam as regras: onde ela
// fica (depois de um capítulo ou cena, ou no começo), a ordem no mesmo lugar, as
// legendas de cada idioma e a lixeira.

const NOT_FOUND = 'Ilustração não encontrada (talvez já tenha sido excluída).'
const MAX_CAPTION = 500
const IMAGE_TYPES = ['image/jpeg', 'image/png']
/** A maior imagem aceita (já reduzida, ela fica bem abaixo disso). */
const MAX_IMAGE_BYTES = 20 * 1024 * 1024

export interface PreparedImage {
  image: { data: Uint8Array; type: string; width: number; height: number }
  thumb: Uint8Array
}

// --- Regras, com o livro já aberto -----------------------------------------------------

export function listIllustrations(db: DatabaseSync): Illustration[] {
  return listIllustrationRows(db)
}

/** Guarda uma imagem nova, no começo do livro (ela escolhe o lugar no painel). */
export function addIllustration(db: DatabaseSync, prepared: PreparedImage, name: unknown, now = new Date()): Illustration {
  const { image, thumb } = prepared
  if (!IMAGE_TYPES.includes(image.type)) throw new StructureError('Tipo de imagem não aceito.')
  if (image.data.length === 0 || image.data.length > MAX_IMAGE_BYTES) throw new StructureError('Imagem grande demais.')
  const id = randomUUID()
  transaction(db, () => {
    insertIllustration(db, { id, name: oneLine(name, 'O nome'), image, thumb, position: nextIllustrationPosition(db, null) }, now)
    touchBook(db, now)
  })
  return readBack(db, id)
}

/** Grava o que o painel mandou. Mudando de lugar, ela vai para o fim do lugar novo. */
export function saveIllustration(db: DatabaseSync, id: string, input: unknown, languages: Language[], now = new Date()): Illustration {
  const values = asIllustrationInput(input, languages)
  const current = getIllustrationRow(db, id)
  if (!current) throw new StructureError(NOT_FOUND)
  if (values.afterId !== null) {
    const item = getItem(db, values.afterId)
    if (!item || item.kind === 'part' || item.deleted_at) throw new StructureError('Escolha um capítulo ou uma cena.')
  }
  transaction(db, () => {
    const position = values.afterId === current.afterId ? current.position : nextIllustrationPosition(db, values.afterId)
    updateIllustration(db, id, values, position, now)
    setIllustrationCaptions(db, id, values.captions)
    touchBook(db, now)
  })
  return readBack(db, id)
}

/** A ordem nova num lugar: a lista tem que ser exatamente as ilustrações dele. */
export function reorderIllustrations(db: DatabaseSync, afterId: unknown, ids: unknown, now = new Date()): Illustration[] {
  const place = afterId === null ? null : asRecordId(afterId, 'lugar')
  const wanted = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
  const current = illustrationIdsAt(db, place)
  if (wanted.length !== current.length || [...wanted].sort().join() !== [...current].sort().join()) {
    throw new StructureError('A ordem não confere com as ilustrações desse lugar.')
  }
  transaction(db, () => {
    setIllustrationPositions(db, wanted, now)
    touchBook(db, now)
  })
  return listIllustrationRows(db)
}

/** A imagem inteira, pronta para a tela ("data:image/jpeg;base64,..."): o manuscrito mostra esta (D8b). */
export function illustrationImage(db: DatabaseSync, id: string): string {
  const image = getIllustrationImage(db, id)
  if (!image) throw new StructureError(NOT_FOUND)
  return `data:${image.type};base64,${Buffer.from(image.data).toString('base64')}`
}

export function trashIllustration(db: DatabaseSync, id: string, now = new Date()): string {
  const deletedAt = now.toISOString()
  if (!markIllustrationDeleted(db, id, deletedAt)) throw new StructureError(NOT_FOUND)
  return deletedAt
}

export function restoreIllustration(db: DatabaseSync, id: string, deletedAt: unknown, now = new Date()): void {
  if (typeof deletedAt !== 'string') throw new StructureError('Pedido inválido: exclusão sem data.')
  if (!undeleteIllustration(db, id, deletedAt, now)) throw new StructureError('Esta ilustração não está mais na lixeira.')
}

// --- Pedidos da tela (pelo IPC): abrem o livro pela pasta, conferem e fecham ----------

export function listBookIllustrations(libraryDir: string, folderName: unknown): Illustration[] {
  return withBook(libraryDir, folderName, (db) => listIllustrations(db))
}

export function addBookIllustration(libraryDir: string, folderName: unknown, prepared: PreparedImage, name: unknown): Illustration {
  return withBook(libraryDir, folderName, (db) => addIllustration(db, prepared, name))
}

export function saveBookIllustration(libraryDir: string, folderName: unknown, id: unknown, input: unknown): Illustration {
  const illustrationId = asRecordId(id, 'ilustração')
  return withBook(libraryDir, folderName, (db, book) => saveIllustration(db, illustrationId, input, book.languages))
}

export function reorderBookIllustrations(libraryDir: string, folderName: unknown, afterId: unknown, ids: unknown): Illustration[] {
  return withBook(libraryDir, folderName, (db) => reorderIllustrations(db, afterId, ids))
}

export function bookIllustrationImage(libraryDir: string, folderName: unknown, id: unknown): string {
  const illustrationId = asRecordId(id, 'ilustração')
  return withBook(libraryDir, folderName, (db) => illustrationImage(db, illustrationId))
}

export function trashBookIllustration(libraryDir: string, folderName: unknown, id: unknown): string {
  const illustrationId = asRecordId(id, 'ilustração')
  return withBook(libraryDir, folderName, (db) => trashIllustration(db, illustrationId))
}

export function restoreBookIllustration(libraryDir: string, folderName: unknown, id: unknown, deletedAt: unknown): void {
  const illustrationId = asRecordId(id, 'ilustração')
  withBook(libraryDir, folderName, (db) => restoreIllustration(db, illustrationId, deletedAt))
}

// --- Conferências -------------------------------------------------------------------

function readBack(db: DatabaseSync, id: string): Illustration {
  const illustration = getIllustrationRow(db, id)
  if (!illustration) throw new Error('A ilustração foi gravada, mas não pôde ser lida de volta.')
  return illustration
}

/** O que o painel mandou, conferido: nome numa linha, jeito conhecido, legendas só dos idiomas do livro. */
export function asIllustrationInput(value: unknown, languages: Language[]): IllustrationInput {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const display = ILLUSTRATION_DISPLAYS.find((item) => item === raw['display'])
  if (!display) throw new StructureError('Jeito de mostrar desconhecido.')
  const afterId = raw['afterId'] === null || raw['afterId'] === undefined ? null : asRecordId(raw['afterId'], 'lugar')
  const rawCaptions = (typeof raw['captions'] === 'object' && raw['captions'] !== null ? raw['captions'] : {}) as Record<
    string,
    unknown
  >
  const captions: Partial<Record<Language, string>> = {}
  for (const language of languages) captions[language] = oneLine(rawCaptions[language], 'A legenda', MAX_CAPTION)
  return { name: oneLine(raw['name'], 'O nome'), display, afterId, captions }
}
