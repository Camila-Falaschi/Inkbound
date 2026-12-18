import { describe, expect, it } from 'vitest'
import { MANUSCRIPT_SCHEMA } from './extensions'
import { rangeInParagraph } from './useFindInText'

// "Silêncio." / (vazio) / "Kael partiu numa **manhã** de chuva."
const doc = MANUSCRIPT_SCHEMA.nodeFromJSON({
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Silêncio.' }] },
    { type: 'paragraph' },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Kael partiu numa ' },
        { type: 'text', text: 'manhã', marks: [{ type: 'bold' }] },
        { type: 'text', text: ' de chuva.' }
      ]
    }
  ]
})

describe('achar o trecho no parágrafo', () => {
  it('acha sem acento e atravessando o negrito, na posição certa do editor', () => {
    const range = rangeInParagraph(doc, 3, 'MANHA DE')
    expect(range).not.toBeNull()
    expect(doc.textBetween(range!.from, range!.to)).toBe('manhã de')
    const first = rangeInParagraph(doc, 1, 'silencio')
    expect(doc.textBetween(first!.from, first!.to)).toBe('Silêncio')
  })

  it('parágrafo sem o trecho, vazio ou que não existe: null', () => {
    expect(rangeInParagraph(doc, 1, 'chuva')).toBeNull()
    expect(rangeInParagraph(doc, 2, 'chuva')).toBeNull()
    expect(rangeInParagraph(doc, 9, 'chuva')).toBeNull()
  })

  it('a linha que separa ideias não conta: o parágrafo 2 é o de depois dela', () => {
    const withLine = MANUSCRIPT_SCHEMA.nodeFromJSON({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Antes.' }] },
        { type: 'horizontalRule' },
        { type: 'paragraph', content: [{ type: 'text', text: 'Depois da linha.' }] }
      ]
    })
    const range = rangeInParagraph(withLine, 2, 'linha')
    expect(withLine.textBetween(range!.from, range!.to)).toBe('linha')
  })
})
