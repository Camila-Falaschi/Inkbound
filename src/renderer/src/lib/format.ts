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

/** ["pt-BR", "en-US"] → "PT · EN" (etiqueta do cartão do livro). */
export function formatLanguages(languages: Language[]): string {
  return languages.map((language) => language.slice(0, 2).toUpperCase()).join(' · ')
}
