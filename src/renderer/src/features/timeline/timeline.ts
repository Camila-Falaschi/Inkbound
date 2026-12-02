import type { StructureNode } from '../../../../shared/manuscript'
import { compareEvents, yearText, type TimelineEvent } from '../../../../shared/timeline'

// A linha do tempo na tela: a ordem, o marco "A história começa", o rótulo do ano, o
// lugar de um evento que mudou de ano e a ordem nova ao arrastar. Funções puras.

/** Uma linha da tela: um evento ou o marco "A história começa". */
export type TimelineRow =
  | { kind: 'event'; event: TimelineEvent; showYear: boolean }
  | { kind: 'start'; year: number }

/**
 * Os eventos em ordem, com o marco antes dos eventos do ano dele (ou no fim). O ano
 * aparece só na primeira linha de cada ano (o marco conta como a primeira do ano dele).
 */
export function timelineRows(events: TimelineEvent[], storyStart: number | null = null): TimelineRow[] {
  const sorted = [...events].sort(compareEvents)
  const rows: TimelineRow[] = []
  let startShown = storyStart === null
  let lastYear: number | undefined
  for (const event of sorted) {
    if (!startShown && storyStart !== null && event.year >= storyStart) {
      rows.push({ kind: 'start', year: storyStart })
      startShown = true
      lastYear = storyStart
    }
    rows.push({ kind: 'event', event, showYear: event.year !== lastYear })
    lastYear = event.year
  }
  if (!startShown && storyStart !== null) rows.push({ kind: 'start', year: storyStart })
  return rows
}

/**
 * O evento como fica depois de uma mudança no painel. Se o ano mudou, ele vai para o
 * fim do ano novo (a mesma regra do main, para a tela já mostrar onde ele vai ficar).
 */
export function placeAfterChange(events: TimelineEvent[], previous: TimelineEvent, next: TimelineEvent): TimelineEvent {
  if (next.year === previous.year) return next
  const positions = events.filter((event) => event.year === next.year && event.id !== next.id).map((e) => e.position)
  return { ...next, position: positions.length > 0 ? Math.max(...positions) + 1 : 0 }
}

/** A ordem nova de um ano: os ids na ordem em que ficam. null = não muda nada. */
export interface YearOrder {
  year: number
  ids: string[]
}

// Os ids de um ano, na ordem de agora.
function idsOfYear(events: TimelineEvent[], year: number): string[] {
  return events
    .filter((event) => event.year === year)
    .sort(compareEvents)
    .map((event) => event.id)
}

/**
 * Arrastar: o evento vai para antes ou depois de outro, do mesmo ano (arrastar não muda
 * o ano). null se os dois não são do mesmo ano, ou se nada mudaria.
 */
export function moveWithinYear(
  events: TimelineEvent[],
  draggedId: string,
  targetId: string,
  place: 'before' | 'after'
): YearOrder | null {
  const dragged = events.find((event) => event.id === draggedId)
  const target = events.find((event) => event.id === targetId)
  if (!dragged || !target || dragged.id === target.id || dragged.year !== target.year) return null
  const before = idsOfYear(events, dragged.year)
  const ids = before.filter((id) => id !== draggedId)
  ids.splice(ids.indexOf(targetId) + (place === 'after' ? 1 : 0), 0, draggedId)
  return ids.join() === before.join() ? null : { year: dragged.year, ids }
}

/** Alt+↑ / Alt+↓: o evento sobe ou desce uma casa dentro do ano. null = já está na ponta. */
export function moveByStep(events: TimelineEvent[], id: string, step: -1 | 1): YearOrder | null {
  const event = events.find((item) => item.id === id)
  if (!event) return null
  const ids = idsOfYear(events, event.year)
  const index = ids.indexOf(id)
  const to = index + step
  if (to < 0 || to >= ids.length) return null
  ids.splice(index, 1)
  ids.splice(to, 0, id)
  return { year: event.year, ids }
}

/** Os eventos com as posições da ordem nova (para a tela mudar na hora). */
export function applyOrder(events: TimelineEvent[], order: YearOrder): TimelineEvent[] {
  return events.map((event) => {
    const position = order.ids.indexOf(event.id)
    return position >= 0 ? { ...event, position } : event
  })
}

/** A aba "Por personagem": só os eventos ligados a esse personagem. */
export function eventsOf(events: TimelineEvent[], characterId: string): TimelineEvent[] {
  return events.filter((event) => event.characterIds.includes(characterId))
}

/** Um capítulo para ligar a um evento: o número, o título e a cena para abrir. */
export interface ChapterOption {
  id: string
  number: number
  title: string
  /** A primeira cena do capítulo (para "abrir o capítulo"); null = capítulo sem cena. */
  sceneId: string | null
}

/** Os capítulos do livro, na ordem (os de dentro das partes também). */
export function chaptersOf(nodes: StructureNode[]): ChapterOption[] {
  const chapters: ChapterOption[] = []
  for (const node of nodes) {
    if (node.kind === 'chapter') {
      chapters.push({ id: node.id, number: node.number, title: node.title, sceneId: node.children[0]?.id ?? null })
    } else {
      chapters.push(...chaptersOf(node.children))
    }
  }
  return chapters
}

/** "Capítulo 6" ou "Capítulo 6 · O Mercado". */
export function chapterLabel(chapter: ChapterOption, withTitle = false): string {
  return withTitle && chapter.title ? `Capítulo ${chapter.number} · ${chapter.title}` : `Capítulo ${chapter.number}`
}

/** "Ano 21", "Era -300": com a palavra do livro ('' = "Ano"; a tela põe em maiúsculas). */
export function yearLabel(year: number, word = ''): string {
  return yearText(year, word)
}
