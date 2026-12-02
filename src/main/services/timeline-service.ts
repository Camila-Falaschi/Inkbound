import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { MAX_YEAR, MAX_YEAR_WORD, type TimelineEvent, type TimelineEventInput } from '../../shared/timeline'
import { touchBook } from '../repositories/book-repo'
import {
  activeChapterIds,
  activeCharacterIds,
  activePlaceIds,
  eventIdsIn,
  getEventRow,
  getStoryStartYear,
  getYearWord,
  insertEvent,
  listEventRows,
  markEventDeleted,
  nextPositionIn,
  setEventLinks,
  setEventPositions,
  setStoryStartYear,
  setYearWordRow,
  undeleteEvent,
  updateEvent
} from '../repositories/timeline-repo'
import { transaction } from '../storage/database'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'
import { asRecordId, freeText, idList, oneLine } from './text-input'

// Linha do tempo do livro (etapas T1a e T1b; ver as migrações 009 e 010 e shared/timeline.ts).
// O painel do evento salva sozinho enquanto ela escreve: cada salvamento manda o evento
// inteiro, e aqui ele é conferido e gravado de uma vez.

const MAX_NOTES = 100_000
const NOT_FOUND = 'Evento não encontrado (talvez já tenha sido excluído).'

// --- Regras, com o livro já aberto -----------------------------------------------------

export function listTimeline(db: DatabaseSync): TimelineEvent[] {
  return listEventRows(db)
}

/**
 * Cria um evento sem título. year: o ano pedido ("Adicionar evento depois do ano 22");
 * sem ano, o do último evento da linha (ou 0, se ela ainda está vazia). Fica no fim do ano.
 */
export function addEvent(db: DatabaseSync, year?: unknown, now = new Date()): TimelineEvent {
  const events = listEventRows(db)
  const chosen = isYear(year) ? year : (events.at(-1)?.year ?? 0)
  const id = randomUUID()
  transaction(db, () => {
    insertEvent(db, id, chosen, nextPositionIn(db, chosen), now)
    touchBook(db, now)
  })
  return readBack(db, id)
}

/** Grava o evento inteiro. Mudando de ano, ele vai para o fim do ano novo. */
export function saveEvent(db: DatabaseSync, id: string, input: unknown, now = new Date()): TimelineEvent {
  const event = asEventInput(input)
  const current = getEventRow(db, id)
  if (!current) throw new StructureError(NOT_FOUND)
  // Só ligações com quem existe e está fora da lixeira (na ordem do painel).
  const characters = activeCharacterIds(db, event.characterIds)
  const chapters = activeChapterIds(db, event.chapterIds)
  const places = activePlaceIds(db, event.placeIds)
  transaction(db, () => {
    const position = event.year === current.year ? current.position : nextPositionIn(db, event.year)
    updateEvent(db, id, event, position, now)
    setEventLinks(db, id, {
      characterIds: event.characterIds.filter((other) => characters.has(other)),
      chapterIds: event.chapterIds.filter((other) => chapters.has(other)),
      placeIds: event.placeIds.filter((other) => places.has(other))
    })
    touchBook(db, now)
  })
  return readBack(db, id)
}

/** Põe um evento na lixeira. Devolve a data da exclusão, que o Desfazer usa. */
export function trashEvent(db: DatabaseSync, id: string, now = new Date()): string {
  const deletedAt = now.toISOString()
  if (!markEventDeleted(db, id, deletedAt)) throw new StructureError(NOT_FOUND)
  return deletedAt
}

/** Desfaz uma exclusão, se a data for a daquela exclusão. */
export function restoreEvent(db: DatabaseSync, id: string, deletedAt: unknown, now = new Date()): void {
  if (typeof deletedAt !== 'string') throw new StructureError('Pedido inválido: exclusão sem data.')
  if (!undeleteEvent(db, id, deletedAt, now)) throw new StructureError('Este evento não está mais na lixeira.')
}

/**
 * A nova ordem dos eventos de um ano (ela arrastou). A lista precisa ter exatamente os
 * eventos daquele ano: arrastar não muda o ano (isso é no painel).
 */
export function reorderEvents(db: DatabaseSync, year: unknown, ids: unknown, now = new Date()): TimelineEvent[] {
  if (!isYear(year)) throw new StructureError('Pedido inválido: ano sem número.')
  const order = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
  const current = eventIdsIn(db, year)
  const same = order.length === current.length && new Set(order).size === order.length && order.every((id) => current.includes(id))
  if (!same) throw new StructureError('A linha do tempo mudou enquanto você arrastava. Tente de novo.')
  transaction(db, () => {
    setEventPositions(db, order, now)
    touchBook(db, now)
  })
  return listEventRows(db)
}

/** O ano do marco "A história começa" (null = sem marco). */
export function getStoryStart(db: DatabaseSync): number | null {
  return getStoryStartYear(db)
}

/** Põe o marco num ano, ou tira (null). */
export function setStoryStart(db: DatabaseSync, year: unknown, now = new Date()): number | null {
  if (year !== null && !isYear(year)) throw new StructureError('O ano precisa ser um número inteiro (pode ser negativo).')
  transaction(db, () => {
    setStoryStartYear(db, year)
    touchBook(db, now)
  })
  return getStoryStartYear(db)
}

/** Troca a palavra do ano (uma linha, curta; vazia = "Ano"). Devolve como ficou. */
export function setYearWord(db: DatabaseSync, word: unknown, now = new Date()): string {
  const text = oneLine(word, 'A palavra do ano', MAX_YEAR_WORD)
  transaction(db, () => {
    setYearWordRow(db, text)
    touchBook(db, now)
  })
  return getYearWord(db)
}

// --- Pedidos da tela (pelo IPC): abrem o livro pela pasta, conferem e fecham ----------

export function listBookTimeline(
  libraryDir: string,
  folderName: unknown
): { events: TimelineEvent[]; storyStart: number | null; yearWord: string } {
  return withBook(libraryDir, folderName, (db) => ({
    events: listTimeline(db),
    storyStart: getStoryStart(db),
    yearWord: getYearWord(db)
  }))
}

export function setBookYearWord(libraryDir: string, folderName: unknown, word: unknown): string {
  return withBook(libraryDir, folderName, (db) => setYearWord(db, word))
}

export function reorderBookEvents(libraryDir: string, folderName: unknown, year: unknown, ids: unknown): TimelineEvent[] {
  return withBook(libraryDir, folderName, (db) => reorderEvents(db, year, ids))
}

export function setBookStoryStart(libraryDir: string, folderName: unknown, year: unknown): number | null {
  return withBook(libraryDir, folderName, (db) => setStoryStart(db, year))
}

export function addBookEvent(libraryDir: string, folderName: unknown, year: unknown): TimelineEvent {
  return withBook(libraryDir, folderName, (db) => addEvent(db, year))
}

export function saveBookEvent(libraryDir: string, folderName: unknown, id: unknown, input: unknown): TimelineEvent {
  const eventId = asRecordId(id, 'evento')
  return withBook(libraryDir, folderName, (db) => saveEvent(db, eventId, input))
}

export function trashBookEvent(libraryDir: string, folderName: unknown, id: unknown): string {
  const eventId = asRecordId(id, 'evento')
  return withBook(libraryDir, folderName, (db) => trashEvent(db, eventId))
}

export function restoreBookEvent(libraryDir: string, folderName: unknown, id: unknown, deletedAt: unknown): void {
  const eventId = asRecordId(id, 'evento')
  withBook(libraryDir, folderName, (db) => restoreEvent(db, eventId, deletedAt))
}

// --- Conferências -------------------------------------------------------------------

function readBack(db: DatabaseSync, id: string): TimelineEvent {
  const event = getEventRow(db, id)
  if (!event) throw new Error('O evento foi gravado, mas não pôde ser lido de volta.')
  return event
}

/** Um ano: número inteiro, dentro dos limites (pode ser negativo). */
function isYear(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && Math.abs(value) <= MAX_YEAR
}

/** O que o painel mandou, conferido: título e "mais preciso" numa linha, ano inteiro, notas livres. */
export function asEventInput(value: unknown): TimelineEventInput {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  if (!isYear(raw['year'])) throw new StructureError('O ano precisa ser um número inteiro (pode ser negativo).')
  return {
    title: oneLine(raw['title'], 'O título'),
    year: raw['year'],
    when: oneLine(raw['when'], 'A data mais precisa'),
    notes: freeText(raw['notes'], 'As notas', MAX_NOTES, 'end'),
    characterIds: idList(raw['characterIds']),
    chapterIds: idList(raw['chapterIds']),
    placeIds: idList(raw['placeIds'])
  }
}
