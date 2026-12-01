import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Note } from '../../shared/notes'
import { touchBook } from '../repositories/book-repo'
import { getNoteRow, insertNote, listNoteRows, markNoteDeleted, undeleteNote, updateNote } from '../repositories/note-repo'
import { transaction } from '../storage/database'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'
import { asRecordId, freeText } from './text-input'

// Notas do livro (etapa N1; ver a migração 014 e shared/notes.ts). O cartão salva
// sozinho enquanto ela escreve: cada salvamento manda o texto inteiro da nota.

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

/** Grava o texto da nota (sem os espaços do fim) e devolve como ficou. */
export function saveNote(db: DatabaseSync, id: string, body: unknown, now = new Date()): Note {
  const text = freeText(body, 'A nota', MAX_BODY, 'end')
  transaction(db, () => {
    if (!updateNote(db, id, text, now)) throw new StructureError(NOT_FOUND)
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

export function saveBookNote(libraryDir: string, folderName: unknown, id: unknown, body: unknown): Note {
  const noteId = asNoteId(id)
  return withBook(libraryDir, folderName, (db) => saveNote(db, noteId, body))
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

const asNoteId = (value: unknown) => asRecordId(value, 'nota')
