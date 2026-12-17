import { describe, expect, it } from 'vitest'
import { questDateLabel, questLongDate, seedName } from './labels'

describe('nome da seed numa linha', () => {
  it('com título, o título', () => {
    expect(seedName({ title: 'O Faroleiro', premise: 'Um faroleiro recebe cartas endereçadas ao mar.' })).toBe(
      'O Faroleiro'
    )
  })

  it('sem título, a ideia inteira quando é curta', () => {
    expect(seedName({ title: '', premise: '  Duas irmãs e um mapa. ' })).toBe('Duas irmãs e um mapa.')
  })

  it('ideia longa: corta numa palavra inteira, com reticências', () => {
    const name = seedName({
      title: '',
      premise: 'Um faroleiro recebe cartas endereçadas ao mar e começa a responder uma por uma.'
    })
    expect(name).toBe('Um faroleiro recebe cartas endereçadas ao mar e…')
    expect(name.length).toBeLessThanOrEqual(49)
  })
})

describe('data da quest', () => {
  // Datas montadas no fuso da máquina, como as do banco aparecem no app.
  const at = (year: number, month: number, day: number) => new Date(year, month - 1, day, 21, 30).toISOString()
  const now = new Date(2026, 11, 17)

  it('na etiqueta: o dia e o mês curto; o ano só se não for o ano atual', () => {
    expect(questDateLabel(at(2026, 12, 12), now)).toBe('12 dez.')
    expect(questDateLabel(at(2026, 5, 3), now)).toBe('3 mai.')
    expect(questDateLabel(at(2025, 9, 28), now)).toBe('28 set. 2025')
  })

  it('por extenso: o mês inteiro; com alwaysYear, sempre com o ano', () => {
    expect(questLongDate(at(2026, 12, 12), { now })).toBe('12 de dezembro')
    expect(questLongDate(at(2025, 3, 1), { now })).toBe('1 de março de 2025')
    expect(questLongDate(at(2026, 12, 12), { now, alwaysYear: true })).toBe('12 de dezembro de 2026')
  })
})
