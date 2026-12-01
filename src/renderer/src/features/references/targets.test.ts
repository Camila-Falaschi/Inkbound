import { describe, expect, it } from 'vitest'
import type { StructureNode } from '../../../../shared/manuscript'
import { findTarget, firstSentence, referenceTargets } from './targets'

const node = (kind: StructureNode['kind'], id: string, number: number, children: StructureNode[] = [], title = '') =>
  ({ id, kind, title, number, wordCount: 0, children }) as StructureNode

const nodes = [
  node('part', 'p1', 1, [node('chapter', 'c1', 1, [node('scene', 's1', 1)], 'A Partida')]),
  node('chapter', 'c2', 2, [node('scene', 's2', 1, [], 'O Mercado'), node('scene', 's3', 2)])
]

describe('destinos das referências', () => {
  it('capítulos e, quando o capítulo tem mais de uma cena, as cenas dele', () => {
    expect(referenceTargets(nodes)).toEqual([
      { id: 'c1', kind: 'chapter', label: 'Capítulo 1 · A Partida', sceneId: 's1' },
      { id: 'c2', kind: 'chapter', label: 'Capítulo 2', sceneId: 's2' },
      { id: 's2', kind: 'scene', label: 'Capítulo 2 · Cena 1 · O Mercado', sceneId: 's2' },
      { id: 's3', kind: 'scene', label: 'Capítulo 2 · Cena 2', sceneId: 's3' }
    ])
  })

  it('uma cena escondida (capítulo com uma cena só) aparece como o capítulo, mas abre a cena', () => {
    const targets = referenceTargets(nodes)
    expect(findTarget(nodes, targets, 's1')).toEqual({ id: 'c1', kind: 'chapter', label: 'Capítulo 1 · A Partida', sceneId: 's1' })
    expect(findTarget(nodes, targets, 's3')?.label).toBe('Capítulo 2 · Cena 2')
    expect(findTarget(nodes, targets, 'na-lixeira')).toBeNull()
  })

  it('a primeira frase: até o primeiro ponto, ou cortada', () => {
    expect(firstSentence('\nNaquela noite, a cidade acendeu as lanternas. Ninguém perguntou.')).toBe(
      'Naquela noite, a cidade acendeu as lanternas.'
    )
    expect(firstSentence('O quarto estava em silêncio')).toBe('O quarto estava em silêncio')
    expect(firstSentence('a'.repeat(200))).toHaveLength(160)
    expect(firstSentence('')).toBe('')
  })
})
