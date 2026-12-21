import { describe, expect, it } from 'vitest'
import type { StructureNode } from './manuscript'
import { LANGUAGE_NAMES, paperLabel } from './labels'

const node = (kind: StructureNode['kind'], number: number) => ({ kind, number }) as StructureNode

describe('paperLabel', () => {
  it('escreve o rótulo da folha no idioma do texto, com a parte em algarismos romanos', () => {
    expect(paperLabel(node('chapter', 3), 'pt-BR')).toBe('Capítulo 3')
    expect(paperLabel(node('chapter', 3), 'en-US')).toBe('Chapter 3')
    expect(paperLabel(node('chapter', 3), 'it-IT')).toBe('Capitolo 3')
    expect(paperLabel(node('scene', 2), 'it-IT')).toBe('Scena 2')
    expect(paperLabel(node('part', 4), 'it-IT')).toBe('Parte IV')
  })

  it('chama o italiano pelo nome dele', () => {
    expect(LANGUAGE_NAMES['it-IT']).toBe('Italiano')
  })
})
