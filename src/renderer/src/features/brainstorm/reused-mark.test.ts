import { describe, expect, it } from 'vitest'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { fitsSchema, MANUSCRIPT_SCHEMA } from '../manuscript/extensions'
import { BRAINSTORM_SCHEMA, reusedRunsIn } from './reused-mark'

// Um Brainstorm com um trecho trazido para a cena "c1" que passa por dois parágrafos.
const marked: RichTextDoc = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'No começo, ' },
        { type: 'text', text: 'ela era maga', marks: [{ type: 'reused', attrs: { sceneId: 'c1' } }] }
      ]
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'e o dragão', marks: [{ type: 'bold' }, { type: 'reused', attrs: { sceneId: 'c1' } }] },
        { type: 'text', text: ' era o vilão.' }
      ]
    }
  ]
}

describe('o texto cabe no editor', () => {
  it('o Brainstorm abre um texto com a marca', () => {
    expect(fitsSchema(marked, BRAINSTORM_SCHEMA)).toBe(true)
  })

  it('o manuscrito não conhece a marca: o texto não abre (em vez de virar página vazia)', () => {
    expect(fitsSchema(marked, MANUSCRIPT_SCHEMA)).toBe(false)
  })

  it('um texto comum abre nos dois', () => {
    const plain: RichTextDoc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Oi.' }] }] }
    expect(fitsSchema(plain, MANUSCRIPT_SCHEMA)).toBe(true)
    expect(fitsSchema(plain, BRAINSTORM_SCHEMA)).toBe(true)
  })

  it('texto ainda vazio sempre cabe', () => {
    expect(fitsSchema(null, MANUSCRIPT_SCHEMA)).toBe(true)
  })

  it('um tipo de bloco desconhecido não cabe', () => {
    const odd = { type: 'doc', content: [{ type: 'heading', content: [{ type: 'text', text: 'Título' }] }] } as RichTextDoc
    expect(fitsSchema(odd, BRAINSTORM_SCHEMA)).toBe(false)
  })
})

describe('trechos marcados num documento', () => {
  it('acha o trecho dos dois parágrafos como um só, do começo ao fim', () => {
    const doc = BRAINSTORM_SCHEMA.nodeFromJSON(marked)
    const runs = reusedRunsIn(doc)
    expect(runs).toHaveLength(1)
    expect(runs[0]!.sceneId).toBe('c1')
    expect(doc.textBetween(runs[0]!.from, runs[0]!.to, '\n')).toBe('ela era maga\ne o dragão')
  })
})
