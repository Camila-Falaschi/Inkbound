import { describe, expect, it } from 'vitest'
import type { TimelineEvent } from '../../../../shared/timeline'
import { placeAfterChange, timelineRows, yearLabel } from './timeline'

let counter = 0
function event(title: string, year: number, position: number): TimelineEvent {
  counter += 1
  const createdAt = new Date(Date.UTC(2026, 10, 30, 10, counter)).toISOString()
  return { id: title, title, year, when: '', notes: '', position, createdAt, updatedAt: createdAt }
}

describe('linha do tempo na tela', () => {
  const war = event('Guerra', 0, 0)
  const meet = event('Encontro', 21, 0)
  const letter = event('Carta', 21, 1)
  const kings = event('Reis', -300, 0)

  it('em ordem, com o ano só no primeiro evento de cada ano', () => {
    expect(timelineRows([letter, war, meet, kings]).map((row) => [row.event.title, row.showYear])).toEqual([
      ['Reis', true],
      ['Guerra', true],
      ['Encontro', true],
      ['Carta', false]
    ])
  })

  it('mudando de ano, o evento vai para o fim do ano novo; no mesmo ano, fica onde está', () => {
    const events = [war, meet, letter]
    expect(placeAfterChange(events, war, { ...war, year: 21 }).position).toBe(2)
    expect(placeAfterChange(events, war, { ...war, year: 5 }).position).toBe(0)
    expect(placeAfterChange(events, war, { ...war, title: 'A Guerra' })).toEqual({ ...war, title: 'A Guerra' })
  })

  it('o rótulo do ano', () => {
    expect([yearLabel(21), yearLabel(-300)]).toEqual(['Ano 21', 'Ano -300'])
  })
})
