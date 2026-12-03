import { describe, expect, it } from 'vitest'
import type { Illustration } from '../../../../shared/illustrations'
import type { ReferenceTarget } from '../references/targets'
import type { StructureNode } from '../../../../shared/manuscript'
import { cardLabel, illustrationsOnPage, inBookOrder, moveBefore, placeLabel } from './illustrations'

const targets: ReferenceTarget[] = [
  { id: 'c1', kind: 'chapter', label: 'Capítulo 1', sceneId: 's1' },
  { id: 'c3', kind: 'chapter', label: 'Capítulo 3 · Lanternas', sceneId: 's3' },
  { id: 's32', kind: 'scene', label: 'Capítulo 3 · Cena 2', sceneId: 's32' }
]

function illustration(id: string, afterId: string | null, position: number, display: Illustration['display'] = 'centered'): Illustration {
  return { id, name: id, display, afterId, position, captions: {}, thumb: '', width: 1, height: 1, createdAt: '2026-12-01', updatedAt: '2026-12-01' }
}

describe('ilustrações na tela', () => {
  it('os rótulos: o jeito e o lugar', () => {
    expect(placeLabel(null, targets)).toBe('No começo do livro')
    expect(placeLabel('s32', targets)).toBe('Depois do Capítulo 3 · Cena 2')
    expect(placeLabel('sumiu', targets)).toBe('Num lugar que não existe mais')
    expect(cardLabel(illustration('a', 'c3', 0, 'full'), targets)).toBe('Página inteira · Depois do Capítulo 3 · Lanternas')
  })

  it('na ordem do livro: o começo, depois cada lugar na ordem do manuscrito, depois a posição', () => {
    const list = [illustration('lanternas', 's32', 0), illustration('mapa', null, 0), illustration('b', 'c1', 1), illustration('a', 'c1', 0)]
    expect(inBookOrder(list, targets).map((item) => item.id)).toEqual(['mapa', 'a', 'b', 'lanternas'])
  })

  it('arrastar só muda a ordem no mesmo lugar', () => {
    const list = [illustration('a', 'c1', 0), illustration('b', 'c1', 1), illustration('c', 'c1', 2), illustration('x', null, 0)]
    expect(moveBefore(list, 'c', 'a')).toEqual({ afterId: 'c1', ids: ['c', 'a', 'b'] })
    expect(moveBefore(list, 'a', 'b')).toBeNull() // já está antes
    expect(moveBefore(list, 'x', 'a')).toBeNull() // lugares diferentes
  })

  it('na folha: o começo só na primeira cena; embaixo, as da cena e, na última, as do capítulo', () => {
    const node = (id: string, kind: StructureNode['kind'], children: StructureNode[] = []): StructureNode => ({
      id, kind, number: 1, title: '', wordCount: 0, children
    })
    const s1 = node('s1', 'scene')
    const s2 = node('s2', 'scene')
    const c1 = node('c1', 'chapter', [s1, s2])
    const list = [illustration('capa', null, 0), illustration('fim', 'c1', 0), illustration('b', 's1', 1), illustration('a', 's1', 0), illustration('meio', 's2', 0)]
    const ids = (page: { top: Illustration[]; bottom: Illustration[] }) => [page.top.map((item) => item.id), page.bottom.map((item) => item.id)]
    expect(ids(illustrationsOnPage(list, [c1, s1], 's1'))).toEqual([['capa'], ['a', 'b']])
    expect(ids(illustrationsOnPage(list, [c1, s2], 's1'))).toEqual([[], ['meio', 'fim']])
  })
})
