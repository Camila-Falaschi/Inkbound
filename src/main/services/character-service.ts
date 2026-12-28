import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import {
  PORTRAIT_TYPES,
  SUGGESTED_FIELDS,
  type BookCharacter,
  type CharacterField,
  type CharacterInput,
  type RelationInput
} from '../../shared/characters'
import { touchBook } from '../repositories/book-repo'
import {
  deleteRelation,
  getCharacterRow,
  getRelation,
  insertCharacter,
  insertRelation,
  listCharacterRows,
  markCharacterDeleted,
  setCharacterAliases,
  setCharacterPortrait,
  setCharacterFields,
  undeleteCharacter,
  updateCharacter
} from '../repositories/character-repo'
import { transaction } from '../storage/database'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'
import { asRecordId, freeText, oneLine } from './text-input'

// Personagens do livro (etapa P1; ver a migração 006 e shared/characters.ts).
// A ficha salva sozinha enquanto ela escreve: cada salvamento manda o personagem
// inteiro, e aqui ele é conferido e gravado de uma vez.

// Limites só para impedir um pedido absurdo; uma ficha de verdade fica muito abaixo.
const MAX_VALUE = 2000 // o que está escrito num campo
const MAX_NOTES = 100_000
const MAX_FIELDS = 60
const MAX_ALIASES = 30

const NOT_FOUND = 'Personagem não encontrado (talvez já tenha sido excluído).'

// --- Regras, com o livro já aberto -----------------------------------------------------

export function listCharacters(db: DatabaseSync): BookCharacter[] {
  return listCharacterRows(db)
}

/** Cria um personagem (sem nome, ou com um escolhido na Guild), com as informações sugeridas (Idade, Espécie, Ocupação). */
export function addCharacter(db: DatabaseSync, now = new Date(), name: unknown = ''): BookCharacter {
  const chosen = oneLine(name, 'O nome')
  const id = randomUUID()
  transaction(db, () => {
    insertCharacter(db, id, now, chosen)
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
    setCharacterAliases(db, id, character.aliases)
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

/** O maior retrato aceito (já reduzido, ele fica bem abaixo disso). */
const MAX_PORTRAIT_BYTES = 2 * 1024 * 1024

/**
 * Troca a imagem do retrato (D7) ou tira (null). A imagem já chega reduzida (pela
 * tela de escolher, ou de volta pelo Desfazer); aqui só é conferida e gravada.
 */
export function setPortrait(
  db: DatabaseSync,
  id: string,
  image: { data: Uint8Array; type: string } | null,
  now = new Date()
): BookCharacter {
  if (image) {
    if (!PORTRAIT_TYPES.some((type) => type === image.type)) throw new StructureError('Tipo de imagem não aceito.')
    if (image.data.length === 0 || image.data.length > MAX_PORTRAIT_BYTES) throw new StructureError('Imagem grande demais.')
  }
  transaction(db, () => {
    if (!setCharacterPortrait(db, id, image, now)) throw new StructureError(NOT_FOUND)
    touchBook(db, now)
  })
  return readBack(db, id)
}

/** "data:image/png;base64,..." (o Desfazer manda de volta a que estava) → os bytes e o tipo; ou null. */
export function portraitFromDataUrl(value: unknown): { data: Uint8Array; type: string } | null {
  if (value === null) return null
  const match = typeof value === 'string' ? /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(value) : null
  if (!match) throw new StructureError('Pedido inválido: imagem do retrato.')
  return { type: match[1]!, data: new Uint8Array(Buffer.from(match[2]!, 'base64')) }
}

/** Liga dois personagens (fora da lixeira). Devolve a relação como ficou guardada. */
export function relateCharacters(db: DatabaseSync, input: unknown, now = new Date()): RelationInput {
  const relation = asRelationInput(input)
  if (relation.fromId === relation.toId) throw new StructureError('Um personagem não tem relação com ele mesmo.')
  if (!getCharacterRow(db, relation.fromId) || !getCharacterRow(db, relation.toId)) throw new StructureError(NOT_FOUND)
  transaction(db, () => {
    insertRelation(db, randomUUID(), relation, now)
    touchBook(db, now)
  })
  return relation
}

/** Tira uma relação. Devolve como ela estava, para o Desfazer criar de novo. */
export function unrelateCharacters(db: DatabaseSync, id: string, now = new Date()): RelationInput {
  const relation = getRelation(db, id)
  if (!relation) throw new StructureError('Esta relação não existe mais.')
  transaction(db, () => {
    deleteRelation(db, id)
    touchBook(db, now)
  })
  return relation
}

// --- Pedidos da tela (pelo IPC): abrem o livro pela pasta, conferem e fecham ----------

export function listBookCharacters(libraryDir: string, folderName: unknown): BookCharacter[] {
  return withBook(libraryDir, folderName, (db) => listCharacters(db))
}

export function addBookCharacter(libraryDir: string, folderName: unknown, name: unknown = ''): BookCharacter {
  return withBook(libraryDir, folderName, (db) => addCharacter(db, new Date(), name))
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

export function setBookPortrait(
  libraryDir: string,
  folderName: unknown,
  id: unknown,
  image: { data: Uint8Array; type: string } | null
): BookCharacter {
  const characterId = asCharacterId(id)
  return withBook(libraryDir, folderName, (db) => setPortrait(db, characterId, image))
}

// Criar ou tirar uma relação muda duas fichas: a resposta traz os personagens de novo.

export function relateBookCharacters(
  libraryDir: string,
  folderName: unknown,
  input: unknown
): { relation: RelationInput; characters: BookCharacter[] } {
  return withBook(libraryDir, folderName, (db) => {
    const relation = relateCharacters(db, input)
    return { relation, characters: listCharacters(db) }
  })
}

export function unrelateBookCharacters(
  libraryDir: string,
  folderName: unknown,
  relationId: unknown
): { relation: RelationInput; characters: BookCharacter[] } {
  const id = asCharacterId(relationId)
  return withBook(libraryDir, folderName, (db) => {
    const relation = unrelateCharacters(db, id)
    return { relation, characters: listCharacters(db) }
  })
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
  // Apelidos: cada um numa linha; vazios e repetidos saem.
  const rawAliases = Array.isArray(raw['aliases']) ? (raw['aliases'] as unknown[]) : []
  if (rawAliases.length > MAX_ALIASES) throw new StructureError(`Um personagem tem no máximo ${MAX_ALIASES} apelidos.`)
  const aliases = [...new Set(rawAliases.map((alias) => line(alias, 'Um apelido')))].filter((alias) => alias !== '')
  return {
    name: line(raw['name'], 'O nome'),
    role: line(raw['role'], 'O papel'),
    summary: line(raw['summary'], 'A linha sobre o personagem'),
    aliases,
    main: raw['main'] === true,
    fields,
    notes: text(raw['notes'], MAX_NOTES, 'As notas', 'end')
  }
}

/** A relação que a tela mandou, conferida: os dois personagens e os nomes, cada um numa linha. */
function asRelationInput(value: unknown): RelationInput {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  return {
    fromId: asCharacterId(raw['fromId']),
    toId: asCharacterId(raw['toId']),
    label: line(raw['label'], 'O nome da relação'),
    backLabel: line(raw['backLabel'], 'O nome da relação')
  }
}

// As conferências de texto moram em text-input.ts (a linha do tempo usa as mesmas).
const line = oneLine
const text = (value: unknown, max: number, what: string, trim: 'both' | 'end' = 'both') =>
  freeText(value, what, max, trim)
const asCharacterId = (value: unknown) => asRecordId(value, 'personagem')
