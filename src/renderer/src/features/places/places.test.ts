import { describe, expect, it } from 'vitest'
import type { Place } from '../../../../shared/places'
import type { TimelineEvent } from '../../../../shared/timeline'
import { eventsAt, filterPlaces } from './places'

function place(name: string, kind = ''): Place {
  return { id: name, name, kind, fields: [], notes: '', createdAt: '2026-12-01', updatedAt: '2026-12-01' }
}

describe('lista de lugares', () => {
  const places = [place('Ödor', 'Montanha'), place(''), place('Arken', 'Cidade portuária'), place('Bosque Velho')]

  it('por nome, os sem nome no fim', () => {
    expect(filterPlaces(places, '').map((item) => item.name)).toEqual(['Arken', 'Bosque Velho', 'Ödor', ''])
  })

  it('a busca olha o nome e o tipo, sem maiúsculas nem acentos', () => {
    expect(filterPlaces(places, 'odor').map((item) => item.name)).toEqual(['Ödor'])
    expect(filterPlaces(places, 'PORTUARIA').map((item) => item.name)).toEqual(['Arken'])
    expect(filterPlaces(places, 'velho').map((item) => item.name)).toEqual(['Bosque Velho'])
  })
})

describe('eventos aqui', () => {
  function event(id: string, year: number, position: number, placeIds: string[]): TimelineEvent {
    return { id, title: id, year, when: '', notes: '', position, characterIds: [], chapterIds: [], placeIds, createdAt: '2026-12-01', updatedAt: '2026-12-01' }
  }

  it('só os eventos ligados ao lugar, na ordem da linha do tempo', () => {
    const events = [event('Carta', 21, 1, ['arken']), event('Fundação', 7, 0, ['arken', 'bosque']), event('Guerra', 0, 0, ['bosque']), event('Encontro', 21, 0, ['arken'])]
    expect(eventsAt(events, 'arken').map((item) => item.id)).toEqual(['Fundação', 'Encontro', 'Carta'])
    expect(eventsAt(events, 'mar')).toEqual([])
  })
})
