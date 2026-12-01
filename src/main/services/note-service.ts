import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Note, NoteInput } from '../../shared/notes'
import { touchBook } from '../repositories/book-repo'
import {
  getNoteRow,
  insertNote,
  listNoteRows,
  markNoteDeleted,
  setNoteLinks,
  undeleteNote,
  updateNote
} from '../repositories/note-repo'
import { activeChapterIds, activeCharacterIds, activeEventIds, activePlaceIds } from '../repositories/timeline-repo'
import { transaction } from '../storage/database'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'
import { asRecordId, freeText, idList } from './text-input'

// Notas do livro (etapas N1 e N2; ver as migrações 014 e 015 e shared/notes.ts). O
// cartão salva sozinho enquanto ela escreve: cada salvamento manda a nota inteira (o
// texto e as ligações com capítulos, personagens, eventos e lugares).

// Limite só para impedir um pedido absurdo; uma nota de verdade fica muito abaixo.
const MAX_BODY = 20_000

const NOT_FOUND = 'Nota não encontrada (talvez já tenha sido excluída).'

// --- Regras, com o livro já aberto -----------------------------------------------------

export function listNotes(db: DatabaseSync): Note[] {
  return listNoteRows(db)
}

/** Cria uma nota vazia (o cartão abre em edição). */
export function addNote(db: DatabaseSync, now = new Date()): Note {
  const id = randomUUID()
  transaction(db, () => {
    insertNote(db, id, now)
    touchBook(db, now)
  })
  return readBack(db, id)
}

/**
 * Grava a nota inteira (o texto sem os espaços do fim e as ligações) e devolve como
 * ficou. Só ficam as ligações com quem existe e está fora da lixeira.
 */
export function saveNote(db: DatabaseSync, id: string, input: unknown, now = new Date()): Note {
  const note = asNoteInput(input)
  const chapters = activeChapterIds(db, note.chapterIds)
  const characters = activeCharacterIds(db, note.characterIds)
  const events = activeEventIds(db, note.eventIds)
  const places = activePlaceIds(db, note.placeIds)
  transaction(db, () => {
    if (!updateNote(db, id, note.body, now)) throw new StructureError(NOT_FOUND)
    setNoteLinks(db, id, {
      chapterIds: note.chapterIds.filter((other) => chapters.has(other)),
      characterIds: note.characterIds.filter((other) => characters.has(other)),
      eventIds: note.eventIds.filter((other) => events.has(other)),
      placeIds: note.placeIds.filter((other) => places.has(other))
    })
    touchBook(db, now)
  })
  return readBack(db, id)
}

/** Põe uma nota na lixeira. Devolve a data da exclusão, que o Desfazer usa. */
export function trashNote(db: DatabaseSync, id: string, now = new Date()): string {
  const deletedAt = now.toISOString()
  if (!markNoteDeleted(db, id, deletedAt)) throw new StructureError(NOT_FOUND)
  return deletedAt
}

/** Desfaz uma exclusão, se a data for a daquela exclusão. */
export function restoreNote(db: DatabaseSync, id: string, deletedAt: unknown, now = new Date()): void {
  if (typeof deletedAt !== 'string') throw new StructureError('Pedido inválido: exclusão sem data.')
  if (!undeleteNote(db, id, deletedAt, now)) throw new StructureError('Esta nota não está mais na lixeira.')
}

// --- Pedidos da tela (pelo IPC): abrem o livro pela pasta, conferem e fecham ----------

export function listBookNotes(libraryDir: string, folderName: unknown): Note[] {
  return withBook(libraryDir, folderName, (db) => listNotes(db))
}

export function addBookNote(libraryDir: string, folderName: unknown): Note {
  return withBook(libraryDir, folderName, (db) => addNote(db))
}

export function saveBookNote(libraryDir: string, folderName: unknown, id: unknown, input: unknown): Note {
  const noteId = asNoteId(id)
  return withBook(libraryDir, folderName, (db) => saveNote(db, noteId, input))
}

export function trashBookNote(libraryDir: string, folderName: unknown, id: unknown): string {
  const noteId = asNoteId(id)
  return withBook(libraryDir, folderName, (db) => trashNote(db, noteId))
}

export function restoreBookNote(libraryDir: string, folderName: unknown, id: unknown, deletedAt: unknown): void {
  const noteId = asNoteId(id)
  withBook(libraryDir, folderName, (db) => restoreNote(db, noteId, deletedAt))
}

// --- Conferências -------------------------------------------------------------------

function readBack(db: DatabaseSync, id: string): Note {
  const note = getNoteRow(db, id)
  if (!note) throw new Error('A nota foi gravada, mas não pôde ser lida de volta.')
  return note
}

/** O que o cartão mandou, conferido: o texto (sem os espaços do fim) e as listas de ids. */
export function asNoteInput(value: unknown): NoteInput {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  return {
    body: freeText(raw['body'], 'A nota', MAX_BODY, 'end'),
    chapterIds: idList(raw['chapterIds']),
    characterIds: idList(raw['characterIds']),
    eventIds: idList(raw['eventIds']),
    placeIds: idList(raw['placeIds'])
  }
}

const asNoteId = (value: unknown) => asRecordId(value, 'nota')
