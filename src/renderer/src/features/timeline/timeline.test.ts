import { describe, expect, it } from 'vitest'
import type { StructureNode } from '../../../../shared/manuscript'
import type { TimelineEvent } from '../../../../shared/timeline'
import {
  applyOrder,
  chapterLabel,
  chaptersOf,
  eventsOf,
  moveByStep,
  moveWithinYear,
  placeAfterChange,
  timelineRows,
  yearLabel,
  type TimelineRow
} from './timeline'

let counter = 0
function event(title: string, year: number, position: number): TimelineEvent {
  counter += 1
  const createdAt = new Date(Date.UTC(2026, 10, 30, 10, counter)).toISOString()
  return {
    id: title,
    title,
    year,
    when: '',
    notes: '',
    position,
    characterIds: [],
    chapterIds: [],
    placeIds: [],
    createdAt,
    updatedAt: createdAt
  }
}

describe('capítulos para ligar', () => {
  const node = (kind: StructureNode['kind'], id: string, number: number, children: StructureNode[] = [], title = '') =>
    ({ id, kind, title, number, wordCount: 0, children }) as StructureNode

  it('os capítulos em ordem, também os de dentro das partes, com a primeira cena', () => {
    const nodes = [
      node('part', 'p1', 1, [node('chapter', 'c1', 1, [node('scene', 's1', 1), node('scene', 's2', 2)], 'A Partida')]),
      node('chapter', 'c2', 2, []),
      node('chapter', 'c3', 3, [node('scene', 's3', 1)])
    ]
    const chapters = chaptersOf(nodes)
    expect(chapters.map((chapter) => [chapter.id, chapter.sceneId])).toEqual([
      ['c1', 's1'],
      ['c2', null],
      ['c3', 's3']
    ])
    expect([chapterLabel(chapters[0]!), chapterLabel(chapters[0]!, true)]).toEqual(['Capítulo 1', 'Capítulo 1 · A Partida'])
  })
})

const show = (rows: TimelineRow[]) =>
  rows.map((row) => (row.kind === 'start' ? `marco ${row.year}` : `${row.event.title}${row.showYear ? ' (ano)' : ''}`))

describe('linha do tempo na tela', () => {
  const war = event('Guerra', 0, 0)
  const meet = event('Encontro', 21, 0)
  const letter = event('Carta', 21, 1)
  const kings = event('Reis', -300, 0)

  it('em ordem, com o ano só no primeiro evento de cada ano', () => {
    expect(show(timelineRows([letter, war, meet, kings]))).toEqual(['Reis (ano)', 'Guerra (ano)', 'Encontro (ano)', 'Carta'])
  })

  it('o marco fica antes dos eventos do ano dele e leva o rótulo do ano', () => {
    expect(show(timelineRows([letter, war, meet, kings], 21))).toEqual(['Reis (ano)', 'Guerra (ano)', 'marco 21', 'Encontro', 'Carta'])
    expect(show(timelineRows([war, meet], 5))).toEqual(['Guerra (ano)', 'marco 5', 'Encontro (ano)'])
    expect(show(timelineRows([war], 40))).toEqual(['Guerra (ano)', 'marco 40'])
  })

  it('mudando de ano, o evento vai para o fim do ano novo; no mesmo ano, fica onde está', () => {
    const events = [war, meet, letter]
    expect(placeAfterChange(events, war, { ...war, year: 21 }).position).toBe(2)
    expect(placeAfterChange(events, war, { ...war, year: 5 }).position).toBe(0)
    expect(placeAfterChange(events, war, { ...war, title: 'A Guerra' })).toEqual({ ...war, title: 'A Guerra' })
  })

  it('por personagem: só os eventos ligados a ele, com o marco no lugar de sempre', () => {
    const withLuna = { ...meet, characterIds: ['kael', 'luna'] }
    const onlyKael = { ...war, characterIds: ['kael'] }
    const events = [onlyKael, withLuna, letter]
    expect(eventsOf(events, 'luna')).toEqual([withLuna])
    expect(eventsOf(events, 'mira')).toEqual([])
    expect(show(timelineRows(eventsOf(events, 'luna'), 7))).toEqual(['marco 7', 'Encontro (ano)'])
  })

  it('o rótulo do ano', () => {
    expect([yearLabel(21), yearLabel(-300)]).toEqual(['Ano 21', 'Ano -300'])
  })
})

describe('arrastar', () => {
  const a = event('A', 21, 0)
  const b = event('B', 21, 1)
  const c = event('C', 21, 2)
  const other = event('Outro', 0, 0)
  const events = [a, b, c, other]

  it('antes ou depois de outro do mesmo ano', () => {
    expect(moveWithinYear(events, 'C', 'A', 'before')).toEqual({ year: 21, ids: ['C', 'A', 'B'] })
    expect(moveWithinYear(events, 'A', 'B', 'after')).toEqual({ year: 21, ids: ['B', 'A', 'C'] })
  })

  it('de outro ano, ou sem mudar nada, não vale', () => {
    expect(moveWithinYear(events, 'Outro', 'A', 'before')).toBeNull()
    expect(moveWithinYear(events, 'A', 'B', 'before')).toBeNull()
    expect(moveWithinYear(events, 'A', 'A', 'after')).toBeNull()
  })

  it('Alt+↑ / Alt+↓ sobe e desce uma casa, sem passar das pontas', () => {
    expect(moveByStep(events, 'B', -1)).toEqual({ year: 21, ids: ['B', 'A', 'C'] })
    expect(moveByStep(events, 'B', 1)).toEqual({ year: 21, ids: ['A', 'C', 'B'] })
    expect(moveByStep(events, 'A', -1)).toBeNull()
    expect(moveByStep(events, 'Outro', 1)).toBeNull()
  })

  it('a ordem nova vira as posições', () => {
    const moved = applyOrder(events, { year: 21, ids: ['C', 'A', 'B'] })
    expect(moved.map((item) => `${item.id}:${item.position}`)).toEqual(['A:1', 'B:2', 'C:0', 'Outro:0'])
  })
})
