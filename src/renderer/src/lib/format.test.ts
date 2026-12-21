import { describe, expect, it } from 'vitest'
import {
  formatBytes,
  formatRelativeDateTime,
  formatDate,
  formatDateTime,
  formatDayMonth,
  formatEditedAt,
  formatLanguageNames,
  formatSince,
  formatLanguages,
  formatNumber,
  plural
} from './format'

// Datas criadas no fuso do computador (new Date(ano, mês-1, dia, hora)),
// para os testes darem o mesmo resultado em qualquer fuso.
const now = new Date(2026, 9, 3, 10, 0) // 3 de outubro de 2026, 10h

describe('formatSince', () => {
  it('hoje, ontem e poucos dias, para completar uma frase', () => {
    expect(formatSince(new Date(2026, 9, 3, 8, 0).toISOString(), now)).toBe('hoje')
    expect(formatSince(new Date(2026, 9, 2, 23, 30).toISOString(), now)).toBe('ontem')
    expect(formatSince(new Date(2026, 9, 1, 12, 0).toISOString(), now)).toBe('há 2 dias')
  })

  it('mais de uma semana: a data; de outro ano, com o ano', () => {
    expect(formatSince(new Date(2026, 8, 12, 12, 0).toISOString(), now)).toBe('em 12 de set.')
    expect(formatSince(new Date(2025, 11, 24, 12, 0).toISOString(), now)).toBe('em 24 de dez. de 2025')
  })
})

describe('formatEditedAt', () => {
  it('hoje', () => {
    expect(formatEditedAt(new Date(2026, 9, 3, 8, 0).toISOString(), now)).toBe('Editado hoje')
  })

  it('ontem conta pelo calendário, não por 24 horas', () => {
    const lastNight = new Date(2026, 9, 2, 23, 30) // menos de 24 h atrás
    expect(formatEditedAt(lastNight.toISOString(), now)).toBe('Editado ontem')
  })

  it('poucos dias atrás', () => {
    expect(formatEditedAt(new Date(2026, 8, 30, 12, 0).toISOString(), now)).toBe('Editado há 3 dias')
  })

  it('mais de uma semana: mostra a data', () => {
    expect(formatEditedAt(new Date(2026, 8, 12, 12, 0).toISOString(), now)).toBe('Editado em 12 de set.')
  })

  it('outro ano: mostra o ano também', () => {
    expect(formatEditedAt(new Date(2025, 11, 25, 12, 0).toISOString(), now)).toBe(
      'Editado em 25 de dez. de 2025'
    )
  })
})

describe('formatLanguages', () => {
  it('mostra os idiomas como no design', () => {
    expect(formatLanguages(['pt-BR', 'en-US'])).toBe('PT · EN')
    expect(formatLanguages(['en-US'])).toBe('EN')
    expect(formatLanguages(['pt-BR', 'en-US', 'it-IT'])).toBe('PT · EN · IT')
    expect(formatLanguages(['pt-BR', 'en-US'], ' / ')).toBe('PT / EN')
  })

  it('nomes por extenso', () => {
    expect(formatLanguageNames(['pt-BR', 'en-US'])).toBe('Português & English')
    expect(formatLanguageNames(['pt-BR'])).toBe('Português')
    expect(formatLanguageNames(['pt-BR', 'en-US', 'it-IT'])).toBe('Português, English & Italiano')
    expect(formatLanguageNames([])).toBe('')
  })
})

describe('números e datas', () => {
  it('separa milhares com ponto', () => {
    expect(formatNumber(82340)).toBe('82.340')
    expect(formatNumber(0)).toBe('0')
  })

  it('escolhe singular ou plural (zero é plural)', () => {
    expect(plural(1, 'palavra', 'palavras')).toBe('palavra')
    expect(plural(0, 'palavra', 'palavras')).toBe('palavras')
    expect(plural(2, 'capítulo', 'capítulos')).toBe('capítulos')
  })

  it('data completa', () => {
    expect(formatDate(new Date(2026, 9, 3, 12, 0).toISOString())).toBe('3 de out. de 2026')
  })

  it('data com hora', () => {
    expect(formatDateTime(new Date(2026, 9, 3, 16, 28).toISOString())).toBe('3 de out. de 2026, 16:28')
  })

  it('data com hora relativa (último backup)', () => {
    const at = (y: number, m: number, d: number, h: number, min: number) => new Date(y, m, d, h, min).toISOString()
    expect(formatRelativeDateTime(at(2026, 9, 3, 9, 5), now)).toBe('hoje, 09:05')
    expect(formatRelativeDateTime(at(2026, 9, 2, 22, 40), now)).toBe('ontem, 22:40')
    expect(formatRelativeDateTime(at(2026, 8, 12, 16, 45), now)).toBe('12 de set., 16:45')
    expect(formatRelativeDateTime(at(2025, 11, 25, 8, 0), now)).toBe('25 de dez. de 2025, 08:00')
  })

  it('tamanho de arquivo', () => {
    expect(formatBytes(820)).toBe('820 bytes')
    expect(formatBytes(48 * 1024)).toBe('48 KB')
    expect(formatBytes(1.25 * 1024 * 1024)).toBe('1,3 MB')
    expect(formatBytes(3.4 * 1024 ** 3)).toBe('3,4 GB')
  })
})

describe('formatDayMonth', () => {
  it('no ano atual, só dia e mês', () => {
    expect(formatDayMonth(new Date(2026, 8, 28, 15, 0).toISOString(), now)).toBe('28 de set.')
  })

  it('em outro ano, com o ano', () => {
    expect(formatDayMonth(new Date(2025, 11, 2, 9, 0).toISOString(), now)).toBe('2 de dez. de 2025')
  })
})
