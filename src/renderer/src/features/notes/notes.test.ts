import { describe, expect, it } from 'vitest'
import type { BookCharacter } from '../../../../shared/characters'
import type { Note } from '../../../../shared/notes'
import type { Place } from '../../../../shared/places'
import type { TimelineEvent } from '../../../../shared/timeline'
import { filterNotes, linkItems, linksOf } from './notes'

const luna = { id: 'luna', name: 'Luna' } as BookCharacter
const arken = { id: 'arken', name: 'Arken' } as Place
const founding = { id: 'fundacao', title: 'Fundação de Arken' } as TimelineEvent
const chapter = { id: 'cap2', number: 2, title: 'O Começo', sceneId: 'cena' }

const items = linkItems({ chapters: [chapter], characters: [luna], events: [founding], places: [arken] })

function note(id: string, links: Partial<Pick<Note, 'chapterIds' | 'characterIds' | 'eventIds' | 'placeIds'>> = {}): Note {
  return { id, body: id, chapterIds: [], characterIds: [], eventIds: [], placeIds: [], createdAt: '', updatedAt: '', ...links }
}

describe('ligações das notas', () => {
  it('o que pode ser ligado, com o tipo; o capítulo busca também pelo título', () => {
    expect(items.map((item) => `${item.label} (${item.kindLabel})`)).toEqual([
      'Capítulo 2 (Capítulo)',
      'Luna (Personagem)',
      'Fundação de Arken (Evento)',
      'Arken (Lugar)'
    ])
    expect(items[0]?.searchLabel).toBe('Capítulo 2 · O Começo')
  })

  it('as etiquetas do cartão, na ordem dos tipos; ids que a tela não conhece não aparecem', () => {
    const linked = note('a', { placeIds: ['arken'], characterIds: ['luna', 'sumiu'], chapterIds: ['cap2'] })
    expect(linksOf(linked, items).map((item) => item.label)).toEqual(['Capítulo 2', 'Luna', 'Arken'])
  })

  it('os filtros: por tipo, e "Sem ligação" (o que a tela não conhece não conta)', () => {
    const notes = [note('com-luna', { characterIds: ['luna'] }), note('com-arken', { placeIds: ['arken'] }), note('nada'), note('so-lixeira', { characterIds: ['sumiu'] })]
    const ids = (filter: Parameters<typeof filterNotes>[1]) => filterNotes(notes, filter, items).map((item) => item.id)
    expect(ids(undefined)).toEqual(['com-luna', 'com-arken', 'nada', 'so-lixeira'])
    expect(ids('characterIds')).toEqual(['com-luna'])
    expect(ids('placeIds')).toEqual(['com-arken'])
    expect(ids('eventIds')).toEqual([])
    expect(ids('unlinked')).toEqual(['nada', 'so-lixeira'])
  })
})
