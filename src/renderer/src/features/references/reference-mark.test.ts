import { describe, expect, it } from 'vitest'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { fitsSchema, MANUSCRIPT_SCHEMA } from '../manuscript/extensions'
import { referenceRangesIn } from './reference-mark'

const link = (referenceId: string, targetId: string) => ({ type: 'reference', attrs: { referenceId, targetId } })

// "Naquela noite, a cidade" com "Naquela noite" ligado ao capítulo 3 (metade em negrito)
// e "cidade" ligado à cena 2.
const doc: RichTextDoc = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Naquela ', marks: [link('r1', 'cap3')] },
        { type: 'text', text: 'noite', marks: [{ type: 'bold' }, link('r1', 'cap3')] },
        { type: 'text', text: ', a ' },
        { type: 'text', text: 'cidade', marks: [link('r2', 'cena2')] }
      ]
    }
  ]
}

describe('marca da referência', () => {
  it('um texto com referências cabe no editor do manuscrito', () => {
    expect(fitsSchema(doc, MANUSCRIPT_SCHEMA)).toBe(true)
  })

  it('os trechos ligados, na ordem; o mesmo link atravessa o negrito', () => {
    const ranges = referenceRangesIn(MANUSCRIPT_SCHEMA.nodeFromJSON(doc))
    expect(ranges).toEqual([
      { referenceId: 'r1', targetId: 'cap3', from: 1, to: 14 },
      { referenceId: 'r2', targetId: 'cena2', from: 18, to: 24 }
    ])
  })
})
