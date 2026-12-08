import type { WritingDay } from '../../../../shared/library-data'

// Contas do Início (V6), separadas da tela para os testes.

const WEEKDAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const WEEKDAYS_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** "2026-12-08" → o dia no relógio do computador (meia-noite daquele dia). */
function dayOf(date: string): Date {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year!, month! - 1, day!)
}

/** A data no alto do Início: "terça-feira · 8 de dezembro" (o CSS põe em maiúsculas). */
export function homeDate(now: Date): string {
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(now)
  const day = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' }).format(now)
  return `${weekday} · ${day}`
}

/** O nome curto do dia, embaixo de cada estrela: "seg"; o último é "hoje". */
export function starLabel(date: string, isToday: boolean): string {
  return isToday ? 'hoje' : WEEKDAYS_SHORT[dayOf(date).getDay()]!
}

/**
 * O que o leitor de tela lê no lugar da constelação: "Últimos 7 dias: você escreveu
 * no domingo, na segunda e hoje." (a semana vem do mais antigo a hoje).
 */
export function weekSummary(week: readonly WritingDay[]): string {
  const written = week
    .map((day, index) => (day.wrote ? (index === week.length - 1 ? 'hoje' : withArticle(day.date)) : null))
    .filter((name): name is string => name !== null)
  if (written.length === 0) return 'Últimos 7 dias: nenhum dia escrito ainda.'
  return `Últimos 7 dias: você escreveu ${new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(written)}.`
}

// "no domingo", "na segunda" (sábado e domingo são masculinos).
function withArticle(date: string): string {
  const weekday = dayOf(date).getDay()
  return `${weekday === 0 || weekday === 6 ? 'no' : 'na'} ${WEEKDAYS_LONG[weekday]}`
}

/** A estrela de quatro pontas (como a do design), centrada em (x, y), com raio r. */
export function starPath(x: number, y: number, r: number): string {
  return `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`
}
