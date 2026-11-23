import { describe, expect, it } from 'vitest'
import { nameMatcher } from '../../../../shared/names'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { MANUSCRIPT_SCHEMA } from '../manuscript/extensions'
import { nameRangesIn } from './name-highlights'

const text = (value: string, bold = false) => ({ type: 'text', text: value, ...(bold ? { marks: [{ type: 'bold' }] } : {}) })

describe('nomes no texto do manuscrito', () => {
  const matcher = nameMatcher([
    { name: 'Luna', id: 'luna' },
    { name: 'Lu', id: 'luna' },
    { name: 'Kael', id: 'kael' },
    { name: 'a cartógrafa', id: 'luna' },
    { name: 'Kael', id: 'outro' } // nome repetido: vale o primeiro da lista
  ])

  it('acha cada nome com a posição no documento, também depois de uma quebra de linha', () => {
    const doc: RichTextDoc = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [text('Luna e Kael. '), text('A luz', true)] },
        { type: 'paragraph', content: [text('Ela era'), { type: 'hardBreak' }, text('a cartógrafa, a Lu.')] }
      ]
    }
    const node = MANUSCRIPT_SCHEMA.nodeFromJSON(doc)
    const ranges = matcher ? nameRangesIn(node, matcher) : []
    expect(ranges.map((range) => [node.textBetween(range.from, range.to, '', '\n'), range.id])).toEqual([
      ['Luna', 'luna'],
      ['Kael', 'kael'],
      ['a cartógrafa', 'luna'],
      ['Lu', 'luna']
    ])
  })

  it('sem nomes, não há o que procurar', () => {
    expect(nameMatcher([{ name: '  ', id: 'x' }])).toBeNull()
  })
})
