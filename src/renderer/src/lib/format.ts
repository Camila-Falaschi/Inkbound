import type { Language } from '../../../shared/book'
import { LANGUAGE_NAMES } from '../../../shared/labels'

// LANGUAGE_NAMES mora em src/shared/labels.ts (o processo principal também usa).
export { LANGUAGE_NAMES }

// Textos formatados para as telas. Funções puras: recebem "agora" como
// parâmetro para que os testes não dependam do relógio.

/** "Editado hoje", "Editado ontem", "Editado há 3 dias", "Editado em 12 de set." */
export function formatEditedAt(isoDate: string, now: Date = new Date()): string {
  return `Editado ${formatSince(isoDate, now)}`
}

/**
 * Há quanto tempo, para completar uma frase: "hoje", "ontem", "há 3 dias" (até uma
 * semana) e, depois disso, "em 12 de set." (com o ano, se for de outro ano).
 * Ex.: "Editado há 3 dias", "Quest aceita ontem".
 */
export function formatSince(isoDate: string, now: Date = new Date()): string {
  const date = new Date(isoDate)
  const days = calendarDaysBetween(date, now)

  if (days <= 0) return 'hoje'
  if (days === 1) return 'ontem'
  if (days < 7) return `há ${days} dias`

  const sameYear = date.getFullYear() === now.getFullYear()
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
    year: sameYear ? undefined : 'numeric'
  }).format(date)
  return `em ${formatted}`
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

/** "28 de set." no ano atual; "28 de set. de 2025" em outro ano (ex.: data de um fragmento). */
export function formatDayMonth(isoDate: string, now: Date = new Date()): string {
  const date = new Date(isoDate)
  return new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric'
  }).format(date)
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

/** "hoje, 16:45" · "ontem, 09:12" · "3 de out., 16:45" · "3 de out. de 2025, 16:45" */
export function formatRelativeDateTime(isoDate: string, now: Date = new Date()): string {
  const date = new Date(isoDate)
  const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(date)
  const days = calendarDaysBetween(date, now)
  if (days <= 0) return `hoje, ${time}`
  if (days === 1) return `ontem, ${time}`
  const day = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric'
  }).format(date)
  return `${day}, ${time}`
}

/** Tamanho de arquivo: "820 bytes", "48 KB", "1,2 MB", "3,4 GB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  // KB sem casas decimais; MB e GB com uma (ex.: 1,2 MB).
  const digits = unit === 0 ? 0 : 1
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: digits }).format(value)} ${units[unit]}`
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

/** ["pt-BR", "en-US"] → "Português & English"; com três: "Português, English & Italiano". */
export function formatLanguageNames(languages: Language[]): string {
  const names = languages.map((language) => LANGUAGE_NAMES[language])
  const last = names.pop()
  return names.length > 0 ? `${names.join(', ')} & ${last}` : (last ?? '')
}
