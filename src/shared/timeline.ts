// Linha do tempo do livro, usada pelos dois lados (ver a migração 009).
//
// Um evento é do livro e vale para os dois idiomas. A ordem é pelo ano (um número
// inteiro, pode ser negativo) e, dentro do mesmo ano, pela posição.

export interface TimelineEvent {
  id: string
  /** Pode estar vazio (a tela mostra "Sem título"). */
  title: string
  year: number
  /** "Mais preciso": "fim do outono", "na véspera do casamento". */
  when: string
  notes: string
  /** A ordem dentro do mesmo ano. */
  position: number
  /** Os personagens ligados (fora da lixeira), na ordem do painel. */
  characterIds: string[]
  /** Os capítulos ligados (fora da lixeira), na ordem do painel. */
  chapterIds: string[]
  /** Os lugares ligados (fora da lixeira), na ordem do painel. */
  placeIds: string[]
  createdAt: string
  updatedAt: string
}

/** O que o painel manda para salvar (o evento inteiro, como está na tela, com as ligações). */
export interface TimelineEventInput {
  title: string
  year: number
  when: string
  notes: string
  characterIds: string[]
  chapterIds: string[]
  placeIds: string[]
}

/** O título para mostrar: "Sem título" enquanto ela não escreveu um. */
export function eventTitle(event: { title: string }): string {
  return event.title.trim() || 'Sem título'
}

/** A palavra de sempre para o ano, quando o livro não escolheu outra. */
export const DEFAULT_YEAR_WORD = 'Ano'

/** Até quantas letras a palavra escolhida pode ter. */
export const MAX_YEAR_WORD = 30

/** "Ano 21", "Era -300": a palavra do livro ('' = "Ano") e o número (D5). */
export function yearText(year: number, word: string): string {
  return `${word.trim() || DEFAULT_YEAR_WORD} ${year}`
}

/** A ordem da linha do tempo: ano, depois a posição no ano, depois a criação. */
export function compareEvents(a: TimelineEvent, b: TimelineEvent): number {
  return a.year - b.year || a.position - b.position || a.createdAt.localeCompare(b.createdAt)
}

/** Maior e menor ano aceitos (só para impedir um número absurdo). */
export const MAX_YEAR = 1_000_000_000

/** A linha do tempo inteira: os eventos e o ano do marco "A história começa" (null = sem marco). */
export type TimelineListResult =
  | { status: 'ok'; events: TimelineEvent[]; storyStart: number | null; yearWord: string }
  | { status: 'failed'; message: string }

/** Resposta ao trocar a palavra do ano: como ficou guardada ('' = "Ano"). */
export type YearWordResult = { status: 'saved'; yearWord: string } | { status: 'failed'; message: string }

export type StoryStartResult = { status: 'saved'; storyStart: number | null } | { status: 'failed'; message: string }

/** Resposta ao arrastar: os eventos de novo, com as posições novas. */
export type ReorderTimelineResult = { status: 'ok'; events: TimelineEvent[] } | { status: 'failed'; message: string }

export type SaveTimelineEventResult = { status: 'saved'; event: TimelineEvent } | { status: 'failed'; message: string }

/** Resposta ao excluir. deletedAt: a data da exclusão, para o Desfazer. */
export type TrashTimelineEventResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

export type RestoreTimelineEventResult = { status: 'restored' } | { status: 'failed'; message: string }
