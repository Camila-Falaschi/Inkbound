import { describe, expect, it } from 'vitest'
import { backupReminderText, backupUnavailableText, homeDate, starLabel, starPath, weekSummary } from './home'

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
