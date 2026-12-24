import { describe, expect, it } from 'vitest'
import type { GrammarIssue } from '../../../../shared/grammar'
import { fieldRanges, linesIn, segmentsOf } from './field-ranges'

function issue(offset: number, length: number): GrammarIssue {
  return { offset, length, kind: 'grammar', message: '', replacements: [], ruleId: 'X' }
}

const text = 'Nós vai.\n\n— Dois erro aqui'
const known = new Map([
  ['Nós vai.', [issue(0, 7)]],
  ['— Dois erro aqui', [issue(7, 4), issue(2, 9)]]
])

describe('os erros num campo de texto simples', () => {
  it('cada linha é um parágrafo, com o começo dela no campo', () => {
    expect(linesIn(text)).toEqual([
      { start: 0, text: 'Nós vai.' },
      { start: 9, text: '' },
      { start: 10, text: '— Dois erro aqui' }
    ])
  })

  it('a posição na linha vira posição no campo; erros que se cruzam não se repetem', () => {
    const ranges = fieldRanges(text, (line) => known.get(line))
    expect(ranges.map((range) => text.slice(range.from, range.to))).toEqual(['Nós vai', 'Dois erro'])
    expect(ranges[1]).toMatchObject({ line: '— Dois erro aqui', issue: { offset: 2 } })
  })

  it('linha ainda não revisada não tem erro', () => {
    expect(fieldRanges(text, () => undefined)).toEqual([])
  })

  it('os pedaços juntos dão o texto inteiro, na ordem', () => {
    const ranges = fieldRanges(text, (line) => known.get(line))
    const segments = segmentsOf(text, ranges)
    expect(segments.map((segment) => segment.text).join('')).toBe(text)
    expect(segments.filter((segment) => segment.range).map((segment) => segment.text)).toEqual(['Nós vai', 'Dois erro'])
    expect(segmentsOf('sem erro', [])).toEqual([{ text: 'sem erro', range: null }])
    expect(segmentsOf('', [])).toEqual([])
  })
})
