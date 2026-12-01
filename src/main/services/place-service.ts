import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Place, PlaceField, PlaceInput } from '../../shared/places'
import { touchBook } from '../repositories/book-repo'
import {
  getPlaceRow,
  insertPlace,
  listPlaceRows,
  markPlaceDeleted,
  setPlaceFields,
  undeletePlace,
  updatePlace
} from '../repositories/place-repo'
import { transaction } from '../storage/database'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'
import { asRecordId, freeText, oneLine } from './text-input'

// Lugares do livro (etapa L1a; ver a migração 012 e shared/places.ts). Como a ficha
// do personagem: salva sozinha, e cada salvamento manda o lugar inteiro, que aqui é
// conferido e gravado de uma vez.

// Limites só para impedir um pedido absurdo; uma ficha de verdade fica muito abaixo.
const MAX_VALUE = 2000 // o que está escrito num campo
const MAX_NOTES = 100_000
const MAX_FIELDS = 60

const NOT_FOUND = 'Lugar não encontrado (talvez já tenha sido excluído).'

// --- Regras, com o livro já aberto -----------------------------------------------------

export function listPlaces(db: DatabaseSync): Place[] {
  return listPlaceRows(db)
}

/** Cria um lugar sem nome e sem informações (ela cria as que quiser). */
export function addPlace(db: DatabaseSync, now = new Date()): Place {
  const id = randomUUID()
  transaction(db, () => {
    insertPlace(db, id, now)
    touchBook(db, now)
  })
  return readBack(db, id)
}

/** Grava a ficha inteira (o que está na tela) e devolve como ficou. */
export function savePlace(db: DatabaseSync, id: string, input: unknown, now = new Date()): Place {
  const place = asPlaceInput(input)
  transaction(db, () => {
    if (!updatePlace(db, id, place, now)) throw new StructureError(NOT_FOUND)
    setPlaceFields(db, id, place.fields)
    touchBook(db, now)
  })
  return readBack(db, id)
}

/** Põe um lugar na lixeira. Devolve a data da exclusão, que o Desfazer usa. */
export function trashPlace(db: DatabaseSync, id: string, now = new Date()): string {
  const deletedAt = now.toISOString()
  if (!markPlaceDeleted(db, id, deletedAt)) throw new StructureError(NOT_FOUND)
  return deletedAt
}

/** Desfaz uma exclusão, se a data for a daquela exclusão. */
export function restorePlace(db: DatabaseSync, id: string, deletedAt: unknown, now = new Date()): void {
  if (typeof deletedAt !== 'string') throw new StructureError('Pedido inválido: exclusão sem data.')
  if (!undeletePlace(db, id, deletedAt, now)) throw new StructureError('Este lugar não está mais na lixeira.')
}

// --- Pedidos da tela (pelo IPC): abrem o livro pela pasta, conferem e fecham ----------

export function listBookPlaces(libraryDir: string, folderName: unknown): Place[] {
  return withBook(libraryDir, folderName, (db) => listPlaces(db))
}

export function addBookPlace(libraryDir: string, folderName: unknown): Place {
  return withBook(libraryDir, folderName, (db) => addPlace(db))
}

export function saveBookPlace(libraryDir: string, folderName: unknown, id: unknown, input: unknown): Place {
  const placeId = asPlaceId(id)
  return withBook(libraryDir, folderName, (db) => savePlace(db, placeId, input))
}

export function trashBookPlace(libraryDir: string, folderName: unknown, id: unknown): string {
  const placeId = asPlaceId(id)
  return withBook(libraryDir, folderName, (db) => trashPlace(db, placeId))
}

export function restoreBookPlace(libraryDir: string, folderName: unknown, id: unknown, deletedAt: unknown): void {
  const placeId = asPlaceId(id)
  withBook(libraryDir, folderName, (db) => restorePlace(db, placeId, deletedAt))
}

// --- Conferências -------------------------------------------------------------------

function readBack(db: DatabaseSync, id: string): Place {
  const place = getPlaceRow(db, id)
  if (!place) throw new Error('O lugar foi gravado, mas não pôde ser lido de volta.')
  return place
}

/**
 * O que a ficha mandou, conferido: textos sem os espaços das pontas (as notas, só sem
 * os do fim), dentro dos limites; uma informação sem nome e sem nada escrito sai.
 */
export function asPlaceInput(value: unknown): PlaceInput {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const rawFields = Array.isArray(raw['fields']) ? (raw['fields'] as unknown[]) : []
  if (rawFields.length > MAX_FIELDS) throw new StructureError(`Uma ficha tem no máximo ${MAX_FIELDS} informações.`)
  const fields: PlaceField[] = rawFields
    .map((item) => {
      const field = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>
      return {
        label: oneLine(field['label'], 'O nome de uma informação'),
        value: oneLine(field['value'], 'Uma informação', MAX_VALUE)
      }
    })
    .filter((field) => field.label !== '' || field.value !== '')
  return {
    name: oneLine(raw['name'], 'O nome'),
    kind: oneLine(raw['kind'], 'O tipo do lugar'),
    fields,
    notes: freeText(raw['notes'], 'As notas', MAX_NOTES, 'end')
  }
}

const asPlaceId = (value: unknown) => asRecordId(value, 'lugar')
