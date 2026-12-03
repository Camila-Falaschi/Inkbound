import { Schema } from '@tiptap/pm/model'
import { describe, expect, it } from 'vitest'
import type { GrammarIssue } from '../../../../shared/grammar'
import { batchParagraphs, grammarRangesIn, paragraphsIn, splitBatchIssues } from './grammar-marks'

// Um esquema pequeno, só com o que o texto do livro usa: parágrafos e quebra de linha.
const schema = new Schema({
  nodes: {
    doc: { content: 'paragraph+' },
    paragraph: { content: 'inline*', group: 'block' },
    text: { group: 'inline' },
    hardBreak: { inline: true, group: 'inline' }
  }
})

function issue(offset: number, length: number, kind: GrammarIssue['kind'] = 'grammar'): GrammarIssue {
  return { offset, length, kind, message: '', replacements: [], ruleId: 'X' }
}

describe('paragraphsIn e grammarRangesIn', () => {
  const doc = schema.node('doc', null, [
    schema.node('paragraph', null, [schema.text('Nós vai.')]),
    schema.node('paragraph', null, [schema.text('Linha'), schema.node('hardBreak'), schema.text('dois erro')])
  ])

  it('a quebra de linha vira uma letra só, "\\n"', () => {
    expect(paragraphsIn(doc)).toEqual([
      { start: 1, text: 'Nós vai.' },
      { start: 11, text: 'Linha\ndois erro' }
    ])
  })

  it('a posição no parágrafo, somada ao começo, cai no trecho certo do documento', () => {
    const known = new Map([
      ['Nós vai.', [issue(0, 7)]],
      ['Linha\ndois erro', [issue(6, 9, 'spelling')]]
    ])
    const ranges = grammarRangesIn(doc, (text) => known.get(text))
    expect(ranges.map((range) => doc.textBetween(range.from, range.to, '', '\n'))).toEqual(['Nós vai', 'dois erro'])
    expect(ranges[1]!.issue.kind).toBe('spelling')
  })

  it('parágrafo ainda não revisado não tem sublinhado', () => {
    expect(grammarRangesIn(doc, () => undefined)).toEqual([])
  })
})

describe('batchParagraphs e splitBatchIssues', () => {
  it('junta os parágrafos até o máximo, separados por uma linha em branco', () => {
    const batches = batchParagraphs(['aaaa', 'bbbb', 'cccc'], 10)
    expect(batches.map((batch) => batch.text)).toEqual(['aaaa\n\nbbbb', 'cccc'])
    expect(batches[0]!.members).toEqual([
      { text: 'aaaa', start: 0 },
      { text: 'bbbb', start: 6 }
    ])
  })

  it('um parágrafo maior que o máximo vai sozinho e inteiro', () => {
    const batches = batchParagraphs(['curto', 'x'.repeat(20), 'fim'], 10)
    expect(batches.map((batch) => batch.text)).toEqual(['curto', 'x'.repeat(20), 'fim'])
  })

  it('devolve cada problema ao seu parágrafo, com a posição dentro dele', () => {
    const [batch] = batchParagraphs(['Nós vai.', 'Eles foi.'], 100)
    const split = splitBatchIssues(batch!, [issue(0, 7), issue(10, 8), issue(5, 7)])
    expect(split.get('Nós vai.')).toEqual([issue(0, 7)])
    expect(split.get('Eles foi.')).toEqual([issue(0, 8)])
    // O problema que atravessa os dois parágrafos (5 a 12) fica de fora.
  })

  it('parágrafo sem problema volta com a lista vazia (já revisado)', () => {
    const [batch] = batchParagraphs(['Tudo certo.'], 100)
    expect(splitBatchIssues(batch!, []).get('Tudo certo.')).toEqual([])
  })
})
