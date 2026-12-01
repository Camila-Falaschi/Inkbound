import { describe, expect, it } from 'vitest'
import type { StructureNode } from '../../../../shared/manuscript'
import type { BookReference } from '../../../../shared/references'
import { filterReferences, groupReferences, referenceWhere } from './list'

const node = (kind: StructureNode['kind'], id: string, number: number, children: StructureNode[] = [], title = '') =>
  ({ id, kind, title, number, wordCount: 0, children }) as StructureNode

const nodes = [
  node('chapter', 'c1', 1, [node('scene', 's1', 1)], 'A Partida'),
  node('chapter', 'c2', 2, [node('scene', 's2', 1), node('scene', 's3', 2)])
]

function reference(id: string, sceneId: string, chapterId: string, chapterNumber: number, quote: string, targetId = 'c2'): BookReference {
  return { referenceId: id, targetId, sceneId, chapterId, chapterNumber, chapterTitle: chapterId === 'c1' ? 'A Partida' : '', paragraph: 3, quote }
}

const references = [
  reference('r1', 's1', 'c1', 1, 'manhã de chuva'),
  reference('r2', 's1', 'c1', 1, 'Naquela noite', 'c1'),
  reference('r3', 's3', 'c2', 2, 'a cidade')
]

describe('aba Referências', () => {
  it('agrupa pelo capítulo do trecho, na ordem', () => {
    expect(groupReferences(references).map((group) => [group.heading, group.references.map((item) => item.referenceId)])).toEqual([
      ['Capítulo 1 · A Partida', ['r1', 'r2']],
      ['Capítulo 2', ['r3']]
    ])
  })

  it('a busca olha o trecho e o destino, sem maiúsculas nem acentos', () => {
    const label = (item: BookReference) => (item.targetId === 'c1' ? 'Capítulo 1 · A Partida' : 'Capítulo 2')
    expect(filterReferences(references, 'MANHA', label).map((item) => item.referenceId)).toEqual(['r1'])
    expect(filterReferences(references, 'partida', label).map((item) => item.referenceId)).toEqual(['r2'])
    expect(filterReferences(references, '', label)).toHaveLength(3)
  })

  it('onde está o trecho: a cena só aparece quando o capítulo tem mais de uma', () => {
    expect(referenceWhere(references[0]!, nodes)).toBe('Capítulo 1 · parágrafo 3')
    expect(referenceWhere(references[2]!, nodes)).toBe('Capítulo 2 · Cena 2 · parágrafo 3')
  })
})
