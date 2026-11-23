import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { SUGGESTED_FIELDS, type BookCharacter, type CharacterField, type CharacterInput } from '../../shared/characters'
import { touchBook } from '../repositories/book-repo'
import {
  getCharacterRow,
  insertCharacter,
  listCharacterRows,
  markCharacterDeleted,
  setCharacterFields,
  undeleteCharacter,
  updateCharacter
} from '../repositories/character-repo'
import { transaction } from '../storage/database'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'

// Personagens do livro (etapa P1; ver a migração 006 e shared/characters.ts).
// A ficha salva sozinha enquanto ela escreve: cada salvamento manda o personagem
// inteiro, e aqui ele é conferido e gravado de uma vez.

// Limites só para impedir um pedido absurdo; uma ficha de verdade fica muito abaixo.
const MAX_LINE = 300 // nome, papel, linha curta, nome de um campo
const MAX_VALUE = 2000 // o que está escrito num campo
const MAX_NOTES = 100_000
const MAX_FIELDS = 60

const NOT_FOUND = 'Personagem não encontrado (talvez já tenha sido excluído).'

// --- Regras, com o livro já aberto -----------------------------------------------------

export function listCharacters(db: DatabaseSync): BookCharacter[] {
  return listCharacterRows(db)
}

/** Cria um personagem sem nome, com as informações sugeridas (Idade, Espécie, Ocupação). */
export function addCharacter(db: DatabaseSync, now = new Date()): BookCharacter {
  const id = randomUUID()
  transaction(db, () => {
    insertCharacter(db, id, now)
    setCharacterFields(
      db,
      id,
      SUGGESTED_FIELDS.map((label) => ({ label, value: '' }))
    )
    touchBook(db, now)
  })
  return readBack(db, id)
}

/** Grava a ficha inteira (o que está na tela) e devolve como ficou. */
export function saveCharacter(db: DatabaseSync, id: string, input: unknown, now = new Date()): BookCharacter {
  const character = asCharacterInput(input)
  transaction(db, () => {
    if (!updateCharacter(db, id, character, now)) throw new StructureError(NOT_FOUND)
    setCharacterFields(db, id, character.fields)
    touchBook(db, now)
  })
  return readBack(db, id)
}

/** Põe um personagem na lixeira. Devolve a data da exclusão, que o Desfazer usa. */
export function trashCharacter(db: DatabaseSync, id: string, now = new Date()): string {
  const deletedAt = now.toISOString()
  if (!markCharacterDeleted(db, id, deletedAt)) throw new StructureError(NOT_FOUND)
  return deletedAt
}

/** Desfaz uma exclusão, se a data for a daquela exclusão. */
export function restoreCharacter(db: DatabaseSync, id: string, deletedAt: unknown, now = new Date()): void {
  if (typeof deletedAt !== 'string') throw new StructureError('Pedido inválido: exclusão sem data.')
  if (!undeleteCharacter(db, id, deletedAt, now)) throw new StructureError('Este personagem não está mais na lixeira.')
}

// --- Pedidos da tela (pelo IPC): abrem o livro pela pasta, conferem e fecham ----------

export function listBookCharacters(libraryDir: string, folderName: unknown): BookCharacter[] {
  return withBook(libraryDir, folderName, (db) => listCharacters(db))
}

export function addBookCharacter(libraryDir: string, folderName: unknown): BookCharacter {
  return withBook(libraryDir, folderName, (db) => addCharacter(db))
}

export function saveBookCharacter(libraryDir: string, folderName: unknown, id: unknown, input: unknown): BookCharacter {
  const characterId = asCharacterId(id)
  return withBook(libraryDir, folderName, (db) => saveCharacter(db, characterId, input))
}

export function trashBookCharacter(libraryDir: string, folderName: unknown, id: unknown): string {
  const characterId = asCharacterId(id)
  return withBook(libraryDir, folderName, (db) => trashCharacter(db, characterId))
}

export function restoreBookCharacter(libraryDir: string, folderName: unknown, id: unknown, deletedAt: unknown): void {
  const characterId = asCharacterId(id)
  withBook(libraryDir, folderName, (db) => restoreCharacter(db, characterId, deletedAt))
}

// --- Conferências -------------------------------------------------------------------

function readBack(db: DatabaseSync, id: string): BookCharacter {
  const character = getCharacterRow(db, id)
  if (!character) throw new Error('O personagem foi gravado, mas não pôde ser lido de volta.')
  return character
}

/**
 * O que a ficha mandou, conferido: textos sem os espaços das pontas (as notas, só sem
 * os do fim), dentro dos limites; um campo sem nome e sem nada escrito sai.
 */
export function asCharacterInput(value: unknown): CharacterInput {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const rawFields = Array.isArray(raw['fields']) ? (raw['fields'] as unknown[]) : []
  if (rawFields.length > MAX_FIELDS) throw new StructureError(`Uma ficha tem no máximo ${MAX_FIELDS} informações.`)
  const fields: CharacterField[] = rawFields
    .map((item) => {
      const field = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>
      return {
        label: line(field['label'], 'O nome de uma informação'),
        value: line(field['value'], 'Uma informação', MAX_VALUE)
      }
    })
    .filter((field) => field.label !== '' || field.value !== '')
  return {
    name: line(raw['name'], 'O nome'),
    role: line(raw['role'], 'O papel'),
    summary: line(raw['summary'], 'A linha sobre o personagem'),
    main: raw['main'] === true,
    fields,
    notes: text(raw['notes'], MAX_NOTES, 'As notas', 'end')
  }
}

// Uma linha: sem quebras (viram espaço) e sem os espaços das pontas.
function line(value: unknown, what: string, max = MAX_LINE): string {
  return text(typeof value === 'string' ? value.replace(/\s*\n\s*/g, ' ') : value, max, what)
}

function text(value: unknown, max: number, what: string, trim: 'both' | 'end' = 'both'): string {
  const raw = typeof value === 'string' ? value : ''
  const trimmed = trim === 'both' ? raw.trim() : raw.trimEnd()
  if (Array.from(trimmed).length > max) throw new StructureError(`${what} passou do tamanho máximo (${max} letras).`)
  return trimmed
}

function asCharacterId(value: unknown): string {
  if (typeof value !== 'string' || value === '') throw new StructureError('Pedido inválido: personagem sem identificador.')
  return value
}
