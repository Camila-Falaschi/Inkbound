import type { Language } from '../../../shared/book'

// Textos formatados para as telas. Funções puras: recebem "agora" como
// parâmetro para que os testes não dependam do relógio.

/** "Editado hoje", "Editado ontem", "Editado há 3 dias", "Editado em 12 de set." */
export function formatEditedAt(isoDate: string, now: Date = new Date()): string {
  const date = new Date(isoDate)
  const days = calendarDaysBetween(date, now)

  if (days <= 0) return 'Editado hoje'
  if (days === 1) return 'Editado ontem'
  if (days < 7) return `Editado há ${days} dias`

  const sameYear = date.getFullYear() === now.getFullYear()
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
    year: sameYear ? undefined : 'numeric'
  }).format(date)
  return `Editado em ${formatted}`
}

// Conta dias de calendário (no fuso do computador), não blocos de 24 h:
// algo editado ontem às 23h e visto hoje à 1h foi "ontem", não "hoje".
function calendarDaysBetween(from: Date, to: Date): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate())
  return Math.round((end.getTime() - start.getTime()) / 86_400_000)
}

/** "3 de out. de 2026" */
export function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(isoDate)
  )
}

/** "3 de out. de 2026, 16:28" */
export function formatDateTime(isoDate: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(isoDate))
}

/** 82340 → "82.340" */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(value)
}

/** Escolhe singular ou plural: plural(1, 'palavra', 'palavras') → "palavra". Em português, zero é plural. */
export function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? singular : pluralForm
}

/** ["pt-BR", "en-US"] → "PT · EN" (etiqueta do cartão). O separador pode mudar: "PT / EN". */
export function formatLanguages(languages: Language[], separator = ' · '): string {
  return languages.map((language) => language.slice(0, 2).toUpperCase()).join(separator)
}

/** Nome de cada idioma escrito nele mesmo, como no design. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  'pt-BR': 'Português',
  'en-US': 'English'
}

/** ["pt-BR", "en-US"] → "Português & English" */
export function formatLanguageNames(languages: Language[]): string {
  return languages.map((language) => LANGUAGE_NAMES[language]).join(' & ')
}
