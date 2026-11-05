import { describe, expect, it } from 'vitest'
import type { StructureNode } from '../../../../shared/manuscript'
import { reusedBadgeText, reusedRuns } from './reused'

function node(id: string, kind: StructureNode['kind'], number: number, children: StructureNode[] = []): StructureNode {
  return { id, kind, title: '', number, wordCount: 0, children }
}

// Parte I com os capítulos 1 e 2; o capítulo 2 tem duas cenas. Capítulo 3 fora de parte.
const nodes: StructureNode[] = [
  node('parte', 'part', 1, [
    node('cap1', 'chapter', 1, [node('cena1', 'scene', 1)]),
    node('cap2', 'chapter', 2, [node('cena2a', 'scene', 1), node('cena2b', 'scene', 2)])
  ]),
  node('cap3', 'chapter', 3, [node('cena3', 'scene', 1)])
]

describe('etiqueta "usado no Cap. N"', () => {
  it('mostra o número do capítulo da cena, contando o livro todo', () => {
    expect(reusedBadgeText(nodes, 'cena1')).toBe('usado no Cap. 1')
    expect(reusedBadgeText(nodes, 'cena2b')).toBe('usado no Cap. 2')
    expect(reusedBadgeText(nodes, 'cena3')).toBe('usado no Cap. 3')
  })

  it('cena fora da estrutura: o capítulo está na lixeira', () => {
    expect(reusedBadgeText(nodes, 'sumiu')).toBe('usado (capítulo na lixeira)')
  })

  it('o número acompanha a ordem atual dos capítulos', () => {
    const reordered: StructureNode[] = [
      node('cap3', 'chapter', 1, [node('cena3', 'scene', 1)]),
      node('cap1', 'chapter', 2, [node('cena1', 'scene', 1)])
    ]
    expect(reusedBadgeText(reordered, 'cena3')).toBe('usado no Cap. 1')
    expect(reusedBadgeText(reordered, 'cena1')).toBe('usado no Cap. 2')
  })
})

describe('trechos marcados', () => {
  it('pedaços seguidos da mesma cena viram um trecho só', () => {
    const runs = reusedRuns([
      { from: 1, to: 6, sceneId: null },
      { from: 6, to: 12, sceneId: 'a' },
      { from: 12, to: 18, sceneId: 'a' }, // ex.: a parte em negrito do mesmo trecho
      { from: 18, to: 25, sceneId: null }
    ])
    expect(runs).toEqual([{ from: 6, to: 18, sceneId: 'a' }])
  })

  it('um trecho que passa de um parágrafo para outro tem uma etiqueta só', () => {
    // Entre os dois pedaços há a troca de parágrafo (posições 20 e 21), sem texto.
    const runs = reusedRuns([
      { from: 10, to: 20, sceneId: 'a' },
      { from: 22, to: 30, sceneId: 'a' }
    ])
    expect(runs).toEqual([{ from: 10, to: 30, sceneId: 'a' }])
  })

  it('texto sem marca ou de outra cena separa os trechos', () => {
    const runs = reusedRuns([
      { from: 1, to: 5, sceneId: 'a' },
      { from: 5, to: 9, sceneId: null },
      { from: 9, to: 12, sceneId: 'a' },
      { from: 12, to: 15, sceneId: 'b' }
    ])
    expect(runs).toEqual([
      { from: 1, to: 5, sceneId: 'a' },
      { from: 9, to: 12, sceneId: 'a' },
      { from: 12, to: 15, sceneId: 'b' }
    ])
  })

  it('sem marcas, sem trechos', () => {
    expect(reusedRuns([{ from: 1, to: 9, sceneId: null }])).toEqual([])
  })
})
