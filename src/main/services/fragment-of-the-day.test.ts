import { describe, expect, it } from 'vitest'
import { chooseFragmentOfTheDay, localDateKey } from './fragment-of-the-day'

const ids = ['f1', 'f2', 'f3']
const first = () => 0 // o sorteio sempre cai no primeiro candidato

describe('fragmento do dia', () => {
  it('o dia é o do calendário no relógio do computador', () => {
    expect(localDateKey(new Date(2026, 9, 8, 23, 59))).toBe('2026-10-08')
    expect(localDateKey(new Date(2026, 9, 9, 0, 1))).toBe('2026-10-09')
    expect(localDateKey(new Date(2027, 0, 5, 12, 0))).toBe('2027-01-05')
  })

  it('no mesmo dia, o guardado continua', () => {
    const saved = { date: '2026-10-08', fragmentId: 'f3' }
    expect(chooseFragmentOfTheDay(ids, saved, '2026-10-08', { random: first })).toBe('f3')
  })

  it('no dia seguinte, sorteia outro (sem repetir o de ontem)', () => {
    const saved = { date: '2026-10-07', fragmentId: 'f1' }
    expect(chooseFragmentOfTheDay(ids, saved, '2026-10-08', { random: first })).toBe('f2')
    expect(chooseFragmentOfTheDay(ids, saved, '2026-10-08', { random: () => 0.99 })).toBe('f3')
  })

  it('se o guardado foi excluído, sorteia outro', () => {
    const saved = { date: '2026-10-08', fragmentId: 'f9' }
    expect(chooseFragmentOfTheDay(ids, saved, '2026-10-08', { random: first })).toBe('f1')
  })

  it('"Outro" sempre muda, mesmo no mesmo dia', () => {
    const saved = { date: '2026-10-08', fragmentId: 'f1' }
    expect(chooseFragmentOfTheDay(ids, saved, '2026-10-08', { another: true, random: first })).toBe('f2')
  })

  it('com um fragmento só, é sempre ele; sem fragmentos, nenhum', () => {
    const saved = { date: '2026-10-08', fragmentId: 'f1' }
    expect(chooseFragmentOfTheDay(['f1'], saved, '2026-10-08', { another: true })).toBe('f1')
    expect(chooseFragmentOfTheDay(['f1'], null, '2026-10-08')).toBe('f1')
    expect(chooseFragmentOfTheDay([], saved, '2026-10-08')).toBeNull()
  })
})
