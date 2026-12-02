import type { TrashEntry } from '../../../../shared/manuscript'
import type { RecordKind, TrashedRecord } from '../../../../shared/trash'

// A lista da Lixeira (etapa D1): as partes, capítulos e cenas junto com os personagens,
// lugares, eventos, notas e comentários, numa lista só, o mais recente primeiro, com
// filtros por tipo. Funções puras.

/** Uma linha da Lixeira: um item da estrutura ou um dos outros. */
export type TrashLine = { type: 'item'; entry: TrashEntry } | { type: 'record'; record: TrashedRecord }

/** Os filtros do topo. Sem filtro = tudo. */
export type TrashFilter = 'structure' | RecordKind

export const TRASH_FILTERS: { filter: TrashFilter; label: string }[] = [
  { filter: 'structure', label: 'Partes, capítulos e cenas' },
  { filter: 'character', label: 'Personagens' },
  { filter: 'place', label: 'Lugares' },
  { filter: 'event', label: 'Eventos' },
  { filter: 'note', label: 'Notas' },
  { filter: 'comment', label: 'Comentários' },
  { filter: 'illustration', label: 'Ilustrações' }
]

const deletedAtOf = (line: TrashLine) => (line.type === 'item' ? line.entry.deletedAt : line.record.deletedAt)

/** Tudo junto, o mais recente primeiro. */
export function trashLines(entries: TrashEntry[], records: TrashedRecord[]): TrashLine[] {
  return [
    ...entries.map((entry): TrashLine => ({ type: 'item', entry })),
    ...records.map((record): TrashLine => ({ type: 'record', record }))
  ].sort((a, b) => deletedAtOf(b).localeCompare(deletedAtOf(a)))
}

/** As linhas de um filtro. */
export function filterTrash(lines: TrashLine[], filter: TrashFilter | null): TrashLine[] {
  if (!filter) return lines
  return lines.filter((line) => (line.type === 'item' ? filter === 'structure' : line.record.kind === filter))
}

const KIND_NAMES: Record<RecordKind, string> = {
  character: 'Personagem',
  place: 'Lugar',
  event: 'Evento',
  note: 'Nota',
  comment: 'Comentário',
  illustration: 'Ilustração'
}

// O que mostrar quando não há nome: "Personagem sem nome", "Evento sem título"...
const NO_NAME: Record<RecordKind, string> = {
  character: 'sem nome',
  place: 'sem nome',
  event: 'sem título',
  note: 'vazia',
  comment: '',
  illustration: 'sem nome'
}

/** "Personagem · Kael", "Evento sem título", "Nota · E se a Mira…" */
export function recordTitle(record: TrashedRecord): string {
  return record.label ? `${KIND_NAMES[record.kind]} · ${record.label}` : `${KIND_NAMES[record.kind]} ${NO_NAME[record.kind]}`
}

/** Concordância: "Excluída" (nota, ilustração) / "Excluído" (os outros). */
export function deletedWord(record: TrashedRecord): string {
  return record.kind === 'note' || record.kind === 'illustration' ? 'Excluída' : 'Excluído'
}

/** A linha a mais: o papel, o tipo do lugar, o ano do evento (já com a palavra do livro), o trecho comentado. */
export function recordDetail(record: TrashedRecord): string {
  if (!record.detail) return ''
  if (record.kind === 'comment') return `No trecho “${record.detail}”`
  return record.detail
}
