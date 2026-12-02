import { describe, expect, it } from 'vitest'
import type { BookCharacter } from '../../../../shared/characters'
import type { Note } from '../../../../shared/notes'
import type { Place } from '../../../../shared/places'
import type { TimelineEvent } from '../../../../shared/timeline'
import { MAX_NAMES, nameItems, textItems, type JumpData } from './items'

const data: JumpData = {
  targets: [
    { id: 'c3', kind: 'chapter', label: 'Capítulo 3 · Lanternas', sceneId: 's1' },
    { id: 'c4', kind: 'chapter', label: 'Capítulo 4', sceneId: null }
  ],
  characters: [{ id: 'luna', name: 'Luna', aliases: ['Lu'] } as BookCharacter],
  places: [{ id: 'arken', name: 'Arken' } as Place],
  events: [{ id: 'f', title: 'Fundação de Arken', year: 7 } as TimelineEvent],
  notes: [{ id: 'n', body: 'Pesquisar lanternas de papel\ne velas' } as Note],
  yearWord: ''
}

describe('busca rápida', () => {
  it('acha pelos nomes, sem maiúsculas nem acentos, cada um com o tipo e o destino', () => {
    expect(nameItems(data, 'LANTER').map((item) => [item.label, item.hint, item.target.view])).toEqual([
      ['Capítulo 3 · Lanternas', 'Capítulo', 'manuscript'],
      ['Pesquisar lanternas de papel', 'Nota', 'notes']
    ])
    expect(nameItems(data, 'arken').map((item) => item.hint)).toEqual(['Lugar', 'Evento · Ano 7'])
    expect(nameItems(data, 'lu').map((item) => item.label)).toEqual(['Luna']) // pelo apelido também
    expect(nameItems(data, 'capitulo 4')).toEqual([]) // capítulo sem cena: não há para onde ir
    expect(nameItems(data, '  ')).toEqual([])
  })

  it('no máximo alguns nomes', () => {
    const many = { ...data, places: Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, name: `Arken ${i}` }) as Place) }
    expect(nameItems(many, 'arken')).toHaveLength(MAX_NAMES)
  })

  it('os trechos do texto levam ao parágrafo, com a busca para marcar', () => {
    const [item] = textItems([{ sceneId: 's2', chapterNumber: 3, sceneNumber: 2, paragraph: 4, snippet: '…queimou as lanternas…' }], ' lanternas ')
    expect(item).toMatchObject({
      label: '…queimou as lanternas…',
      hint: 'Cap. 3 · Cena 2',
      isText: true,
      target: { view: 'manuscript', sceneId: 's2', findText: 'lanternas', findParagraph: 4 }
    })
  })
})
