import { describe, expect, it } from 'vitest'
import { countWords, docWordCount, isRichTextDoc, paragraphNumbers, type RichTextDoc } from './rich-text'

// Documento de teste: um parágrafo por texto da lista.
function doc(...paragraphs: string[]): RichTextDoc {
  return {
    type: 'doc',
    content: paragraphs.map((text) => ({
      type: 'paragraph',
      content: text ? [{ type: 'text', text }] : undefined
    }))
  }
}

describe('countWords', () => {
  it('conta pedaços separados por espaços', () => {
    expect(countWords('O quarto estava em silêncio.')).toBe(5)
    expect(countWords('  muitos   espaços\tno\nmeio  ')).toBe(4)
    expect(countWords('')).toBe(0)
    expect(countWords('   ')).toBe(0)
  })

  it('palavras com hífen ou apóstrofo contam uma vez', () => {
    expect(countWords('guarda-chuva e copo d’água')).toBe(4)
  })

  it('sinais sozinhos não contam; números contam', () => {
    expect(countWords('Ela parou — e olhou.')).toBe(4)
    expect(countWords('* * *')).toBe(0)
    expect(countWords('Quarenta e 1 dias')).toBe(4)
  })
})

describe('docWordCount', () => {
  it('soma os parágrafos sem grudar a última palavra de um na primeira do outro', () => {
    expect(docWordCount(doc('Fim do primeiro.', 'Começo do segundo.'))).toBe(6)
  })

  it('trechos com formatação diferente na mesma palavra contam uma vez', () => {
    const mixed: RichTextDoc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'pala' },
            { type: 'text', text: 'vra', marks: [{ type: 'bold' }] },
            { type: 'text', text: ' solta' }
          ]
        }
      ]
    }
    expect(docWordCount(mixed)).toBe(2)
  })

  it('quebra de linha (Shift+Enter) separa palavras', () => {
    const lines: RichTextDoc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Querida' }, { type: 'hardBreak' }, { type: 'text', text: 'Mira' }]
        }
      ]
    }
    expect(docWordCount(lines)).toBe(2)
  })

  it('documento vazio tem zero palavras', () => {
    expect(docWordCount(doc(''))).toBe(0)
    expect(docWordCount({ type: 'doc' })).toBe(0)
  })
})

describe('isRichTextDoc', () => {
  it('aceita documentos do editor', () => {
    expect(isRichTextDoc(doc('Olá'))).toBe(true)
    expect(isRichTextDoc({ type: 'doc', content: [] })).toBe(true)
    expect(
      isRichTextDoc({
        type: 'doc',
        content: [{ type: 'paragraph', attrs: {}, content: [{ type: 'text', text: 'a', marks: [{ type: 'italic' }] }] }]
      })
    ).toBe(true)
  })

  it('recusa o que não é documento', () => {
    expect(isRichTextDoc(null)).toBe(false)
    expect(isRichTextDoc('texto')).toBe(false)
    expect(isRichTextDoc([])).toBe(false)
    expect(isRichTextDoc({ type: 'paragraph' })).toBe(false) // não é o documento inteiro
    expect(isRichTextDoc({ type: 'doc', content: 'texto' })).toBe(false)
    expect(isRichTextDoc({ type: 'doc', content: [{ type: 'text', text: 42 }] })).toBe(false)
    expect(isRichTextDoc({ type: 'doc', content: [{ text: 'sem tipo' }] })).toBe(false)
    expect(isRichTextDoc({ type: 'doc', content: [{ type: 'text', text: 'a', marks: ['bold'] }] })).toBe(false)
  })

  it('recusa documentos fundos demais', () => {
    let node: Record<string, unknown> = { type: 'text', text: 'fundo' }
    for (let level = 0; level < 40; level++) node = { type: 'paragraph', content: [node] }
    expect(isRichTextDoc({ type: 'doc', content: [node] })).toBe(false)
  })
})

describe('números dos parágrafos', () => {
  it('a linha que separa ideias não conta; nem as palavras dela', () => {
    const withLine: RichTextDoc = {
      type: 'doc',
      content: [...doc('Um.', '').content!, { type: 'horizontalRule' }, ...doc('Dois três.').content!]
    }
    expect(paragraphNumbers(withLine)).toEqual([1, 2, 2, 3])
    expect(docWordCount(withLine)).toBe(3)
    expect(paragraphNumbers(null)).toEqual([])
  })
})
