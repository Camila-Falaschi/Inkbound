import { compareEvents, type TimelineEvent } from '../../../../shared/timeline'

// A linha do tempo na tela: a ordem, o rótulo do ano e o lugar de um evento que mudou
// de ano. Funções puras: recebem os eventos já carregados.

/** Os eventos em ordem, cada um dizendo se mostra o ano (só o primeiro de cada ano mostra). */
export function timelineRows(events: TimelineEvent[]): { event: TimelineEvent; showYear: boolean }[] {
  const sorted = [...events].sort(compareEvents)
  return sorted.map((event, index) => ({ event, showYear: index === 0 || sorted[index - 1]?.year !== event.year }))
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

/** "Ano 21", "Ano -300" (a tela põe em maiúsculas). */
export function yearLabel(year: number): string {
  return `Ano ${year}`
}
