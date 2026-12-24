import { describe, expect, it } from 'vitest'
import {
  backupReminderText,
  backupUnavailableText,
  homeDate,
  starLabel,
  starPath,
  weekRange,
  weekSummary,
  weekTitle
} from './home'

// 2 a 8 de dezembro de 2026: quarta a terça.
const week = ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08']

describe('Início', () => {
  it('a data no alto: dia da semana e dia do mês', () => {
    expect(homeDate(new Date(2026, 11, 8, 10))).toBe('terça-feira · 8 de dezembro')
  })

  it('o nome curto de cada dia, e "hoje" no último', () => {
    expect(week.map((date, index) => starLabel(date, index === 6))).toEqual([
      'qua',
      'qui',
      'sex',
      'sáb',
      'dom',
      'seg',
      'hoje'
    ])
  })

  it('o que o leitor de tela lê: os dias escritos, com o artigo certo', () => {
    const wrote = (days: number[]) => week.map((date, index) => ({ date, wrote: days.includes(index) }))
    expect(weekSummary(wrote([]))).toBe('Últimos 7 dias: nenhum dia escrito ainda.')
    expect(weekSummary(wrote([3, 4, 6]))).toBe('Últimos 7 dias: você escreveu no sábado, no domingo e hoje.')
    expect(weekSummary(wrote([0]))).toBe('Últimos 7 dias: você escreveu na quarta.')
  })

  it('uma semana de antes diz de que dias é, e o último dia não é "hoje"', () => {
    const now = new Date(2026, 11, 24)
    const days = (first: Date, wrote: number[]) =>
      Array.from({ length: 7 }, (_, index) => {
        const day = new Date(first.getFullYear(), first.getMonth(), first.getDate() + index)
        const pad = (value: number) => String(value).padStart(2, '0')
        return { date: `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`, wrote: wrote.includes(index) }
      })
    const december = days(new Date(2026, 11, 2), [6])
    expect(weekRange(december, now)).toBe('2 a 8 de dezembro')
    expect(weekSummary(december, true, now)).toBe('De 2 a 8 de dezembro: você escreveu na terça.')
    expect(weekTitle(december, true, now)).toBe('2 A 8 DE DEZEMBRO, EM ESTRELAS')
    expect(weekTitle(december, false, now)).toBe('ESTA SEMANA, EM ESTRELAS')
    expect(weekRange(days(new Date(2026, 10, 28), []), now)).toBe('28 de novembro a 4 de dezembro')
    expect(weekRange(days(new Date(2025, 11, 28), []), now)).toBe('28 de dezembro a 3 de janeiro')
    expect(weekRange(days(new Date(2025, 11, 28), []), new Date(2027, 0, 5))).toBe('28 de dezembro a 3 de janeiro de 2026')
    expect(weekSummary(days(new Date(2026, 11, 2), []), true, now)).toBe('De 2 a 8 de dezembro: nenhum dia escrito.')
  })

  it('o lembrete de backup: há quantos dias, ou nenhum backup ainda', () => {
    expect(backupReminderText(9)).toBe('Seu último backup foi há 9 dias, e você escreveu depois dele.')
    expect(backupReminderText(1)).toBe('Seu último backup foi há 1 dia, e você escreveu depois dele.')
    expect(backupReminderText(null)).toBe('Seus livros ainda não têm backup.')
  })

  it('o lembrete com o HD desligado diz o disco', () => {
    expect(backupUnavailableText('E:\\Backups Inkbound')).toBe(
      'A pasta de backup não está acessível. Ligue o disco E: e tente de novo.'
    )
    expect(backupUnavailableText('f:\\backup')).toBe('A pasta de backup não está acessível. Ligue o disco F: e tente de novo.')
    expect(backupUnavailableText('\\\\servidor\\backups')).toBe(
      'A pasta de backup não está acessível. Ligue o HD externo e tente de novo.'
    )
    expect(backupUnavailableText(null)).toBe('A pasta de backup não está acessível. Ligue o HD externo e tente de novo.')
  })

  it('a estrela de quatro pontas do design', () => {
    expect(starPath(30, 86, 14)).toBe('M30 72 Q30 86 44 86 Q30 86 30 100 Q30 86 16 86 Q30 86 30 72Z')
  })
})
