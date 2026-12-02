import type { DatabaseSync } from 'node:sqlite'
import type { Language } from '../../shared/book'
import { yearText } from '../../shared/timeline'
import type { RecordKind, TrashedRecord } from '../../shared/trash'
import {
  trashedCharacters,
  trashedComments,
  trashedEvents,
  trashedIllustrations,
  trashedNotes,
  trashedPlaces,
  type TrashedRow
} from '../repositories/record-trash-repo'
import { getYearWord } from '../repositories/timeline-repo'
import { restoreCharacter } from './character-service'
import { restoreComment } from './comment-service'
import { restoreIllustration } from './illustration-service'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'
import { restoreNote } from './note-service'
import { restorePlace } from './place-service'
import { bookLanguage } from './structure-service'
import { asRecordId } from './text-input'
import { restoreEvent } from './timeline-service'

// A Lixeira do livro para personagens, lugares, eventos, notas e comentários (etapa D1;
// ver shared/trash.ts). Listar junta o que está na lixeira de cada um, o mais recente
// primeiro; restaurar chama o restaurar de cada um com a data da exclusão (o mesmo do
// Desfazer, que confere a data).

/** Até quantas letras do texto de uma nota ou comentário vão para a lista. */
const MAX_LABEL = 120

const RESTORE: Record<RecordKind, (db: DatabaseSync, id: string, deletedAt: unknown) => void> = {
  character: restoreCharacter,
  place: restorePlace,
  event: restoreEvent,
  note: restoreNote,
  comment: restoreComment,
  illustration: restoreIllustration
}

/** O que está na lixeira (fora as partes, capítulos e cenas), o mais recente primeiro. */
export function listTrashedRecords(db: DatabaseSync, language: Language): TrashedRecord[] {
  const of = (kind: RecordKind, rows: TrashedRow[]): TrashedRecord[] =>
    rows.map((row) => ({ kind, id: row.id, label: shorten(row.label), detail: shorten(row.detail), deletedAt: row.deletedAt }))
  // Os eventos dizem o ano com a palavra do livro ("Ano 21", "Era 21").
  const word = getYearWord(db)
  const events = trashedEvents(db).map((row) => ({ ...row, detail: yearText(Number(row.detail), word) }))
  return [
    ...of('character', trashedCharacters(db)),
    ...of('place', trashedPlaces(db)),
    ...of('event', events),
    ...of('note', trashedNotes(db)),
    ...of('comment', trashedComments(db, language)),
    ...of('illustration', trashedIllustrations(db))
  ].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
}

/** Tira da lixeira um personagem, lugar, evento, nota ou comentário. */
export function restoreRecord(db: DatabaseSync, kind: unknown, id: string, deletedAt: unknown): void {
  if (typeof kind !== 'string' || !(kind in RESTORE)) throw new StructureError('Pedido inválido: tipo desconhecido.')
  RESTORE[kind as RecordKind](db, id, deletedAt)
}

// --- Pedidos da tela (pelo IPC) -------------------------------------------------------

export function listBookTrashedRecords(libraryDir: string, folderName: unknown, language: unknown): TrashedRecord[] {
  return withBook(libraryDir, folderName, (db, book) => listTrashedRecords(db, bookLanguage(book, language)))
}

export function restoreBookRecord(
  libraryDir: string,
  folderName: unknown,
  kind: unknown,
  id: unknown,
  deletedAt: unknown
): void {
  const recordId = asRecordId(id, 'item')
  withBook(libraryDir, folderName, (db) => restoreRecord(db, kind, recordId, deletedAt))
}

// Uma linha só, curta (o texto de uma nota pode ter parágrafos).
function shorten(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length <= MAX_LABEL ? line : `${line.slice(0, MAX_LABEL - 1).trimEnd()}…`
}
