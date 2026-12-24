import type { WritingDay } from '../../../../shared/library-data'
import { plural } from '../../lib/format'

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

/** Os dias de uma semana: "10 a 16 de dezembro", "28 de novembro a 4 de dezembro". */
export function weekRange(week: readonly WritingDay[], now = new Date()): string {
  const first = dayOf(week[0]!.date)
  const last = dayOf(week.at(-1)!.date)
  const month = (date: Date) => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(date)
  const start = first.getMonth() === last.getMonth() ? `${first.getDate()}` : `${first.getDate()} de ${month(first)}`
  // O ano só aparece quando não é o de agora.
  const year = last.getFullYear() === now.getFullYear() ? '' : ` de ${last.getFullYear()}`
  return `${start} a ${last.getDate()} de ${month(last)}${year}`
}

/** O título em cima da constelação. past: uma semana de antes. */
export function weekTitle(week: readonly WritingDay[], past: boolean, now = new Date()): string {
  return past ? `${weekRange(week, now).toUpperCase()}, EM ESTRELAS` : 'ESTA SEMANA, EM ESTRELAS'
}

/**
 * O que o leitor de tela lê no lugar da constelação: "Últimos 7 dias: você escreveu
 * no domingo, na segunda e hoje." (a semana vem do mais antigo ao mais novo).
 */
export function weekSummary(week: readonly WritingDay[], past = false, now = new Date()): string {
  const written = week
    .map((day, index) => (day.wrote ? (!past && index === week.length - 1 ? 'hoje' : withArticle(day.date)) : null))
    .filter((name): name is string => name !== null)
  const when = past ? `De ${weekRange(week, now)}` : 'Últimos 7 dias'
  if (written.length === 0) return `${when}: nenhum dia escrito${past ? '' : ' ainda'}.`
  return `${when}: você escreveu ${new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(written)}.`
}

// "no domingo", "na segunda" (sábado e domingo são masculinos).
function withArticle(date: string): string {
  const weekday = dayOf(date).getDay()
  return `${weekday === 0 || weekday === 6 ? 'no' : 'na'} ${WEEKDAYS_LONG[weekday]}`
}

/** O texto do lembrete de backup (AJ13). daysSince null: nunca houve backup. */
export function backupReminderText(daysSince: number | null): string {
  if (daysSince === null) return 'Seus livros ainda não têm backup.'
  return `Seu último backup foi há ${daysSince} ${plural(daysSince, 'dia', 'dias')}, e você escreveu depois dele.`
}

/**
 * O lembrete com o HD desligado: diz o disco da pasta de backup ("E:"), quando a pasta
 * é de um disco com letra; senão, fala do HD externo.
 */
export function backupUnavailableText(backupDir: string | null): string {
  const drive = backupDir?.match(/^([a-z]:)/i)?.[1]?.toUpperCase()
  return `A pasta de backup não está acessível. ${drive ? `Ligue o disco ${drive}` : 'Ligue o HD externo'} e tente de novo.`
}

/** A estrela de quatro pontas (como a do design), centrada em (x, y), com raio r. */
export function starPath(x: number, y: number, r: number): string {
  return `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`
}
