import { describe, expect, it } from 'vitest'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { BRAINSTORM_SCHEMA } from '../brainstorm/reused-mark'
import { fitsSchema, MANUSCRIPT_SCHEMA } from '../manuscript/extensions'
import { commentRangesIn } from './comment-mark'

// Um texto com dois comentários: "a" num trecho que passa por dois parágrafos e
// "b" por cima de parte dele.
const commented: RichTextDoc = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'O quarto ' },
        { type: 'text', text: 'estava em silêncio.', marks: [{ type: 'comment', attrs: { commentId: 'a' } }] }
      ]
    },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Ela olhou',
          marks: [
            { type: 'comment', attrs: { commentId: 'a' } },
            { type: 'comment', attrs: { commentId: 'b' } }
          ]
        },
        { type: 'text', text: ' pela janela.' }
      ]
    }
  ]
}

describe('marca do comentário no texto', () => {
  it('um texto comentado abre no manuscrito (e no Brainstorm, que usa as mesmas extensões)', () => {
    expect(fitsSchema(commented, MANUSCRIPT_SCHEMA)).toBe(true)
    expect(fitsSchema(commented, BRAINSTORM_SCHEMA)).toBe(true)
  })

  it('acha o trecho de cada comentário, mesmo passando de um parágrafo para outro', () => {
    const doc = MANUSCRIPT_SCHEMA.nodeFromJSON(commented)
    const ranges = commentRangesIn(doc)
    expect(ranges.map((range) => [range.commentId, doc.textBetween(range.from, range.to, '|')])).toEqual([
      ['a', 'estava em silêncio.|Ela olhou'],
      ['b', 'Ela olhou']
    ])
  })
})
