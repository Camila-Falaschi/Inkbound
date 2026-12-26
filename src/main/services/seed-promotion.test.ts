import { SEPARATOR_TEXT } from '../../shared/separator-text'
import { describe, expect, it } from 'vitest'
import type { SeedFragment } from '../../shared/library-data'
import type { RichTextDoc } from '../../shared/rich-text'
import { brainstormFromSeed, promotedBookTitle } from './seed-promotion'

const italic = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text, marks: [{ type: 'italic' }] }] })

describe('título do livro promovido', () => {
  it('o do conto; sem ele, o da seed; sem nenhum, "Sem título"', () => {
    expect(promotedBookTitle({ title: 'Seed' }, { title: 'O Faroleiro' })).toBe('O Faroleiro')
    expect(promotedBookTitle({ title: 'O Mapa Mentiroso' }, { title: '  ' })).toBe('O Mapa Mentiroso')
    expect(promotedBookTitle({ title: '' }, { title: '' })).toBe('Sem título')
    expect(promotedBookTitle({ title: '' }, null)).toBe('Sem título')
  })
})

describe('Brainstorm do livro promovido', () => {
  const quote: SeedFragment = { id: 'f1', kind: 'quote', text: 'Mapas são promessas.', source: 'anônimo', meaning: '' }
  const word: SeedFragment = { id: 'f2', kind: 'word', text: 'petricor', source: '', meaning: 'cheiro de chuva' }
  const story: RichTextDoc = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'A primeira ' }, { type: 'text', text: 'carta', marks: [{ type: 'bold' }] }] },
      { type: 'paragraph' },
      { type: 'paragraph', content: [{ type: 'text', text: 'Ele não abriu.' }] }
    ]
  }

  it('notas em itálico (ideia, inspiração e fragmentos) e depois o conto, sem os parágrafos vazios', () => {
    expect(
      brainstormFromSeed(
        { title: '', premise: ' Um faroleiro e\no mar. ', inspiration: 'Holocene — Bon Iver', fragments: [quote, word] },
        { doc: story }
      )
    ).toEqual({
      type: 'doc',
      content: [
        italic('Ideia: Um faroleiro e o mar.'),
        italic('Inspiração: Holocene — Bon Iver'),
        italic('Fragmento: Mapas são promessas. — anônimo'),
        italic('Fragmento: petricor — cheiro de chuva'),
        story.content![0],
        story.content![2]
      ]
    })
  })

  it('a fileira que separa ideias vira a linha do editor (ajuste 36)', () => {
    const line = { type: 'horizontalRule' }
    const fragment = { ...quote, source: '', text: `um\n${SEPARATOR_TEXT}\ndois` }
    const doc = brainstormFromSeed({ title: '', premise: `Uma ideia.\n${SEPARATOR_TEXT}\nOutra\nideia.`, inspiration: '', fragments: [fragment] }, null)
    expect(doc.content?.slice(0, 6)).toEqual([
      italic('Ideia: Uma ideia.'), line, italic('Outra ideia.'),
      italic('Fragmento: um'), line, italic('dois')
    ])
  })

  it('várias inspirações: uma nota para cada (ajuste 28)', () => {
    const doc = brainstormFromSeed({ title: '', premise: 'Uma ideia.', inspiration: 'Full Bloom\nUma cena', fragments: [] }, null)
    expect(doc.content?.slice(1, 3)).toEqual([italic('Inspiração: Full Bloom'), italic('Inspiração: Uma cena')])
  })

  it('seed com título: o título entra na nota da ideia', () => {
    const doc = brainstormFromSeed({ title: 'O Mapa', premise: 'Duas irmãs e um mapa.', inspiration: '', fragments: [] }, null)
    // Termina num parágrafo vazio, sem itálico: é ali que ela começa a escrever.
    expect(doc).toEqual({ type: 'doc', content: [italic('Ideia (O Mapa): Duas irmãs e um mapa.'), { type: 'paragraph' }] })
  })

  it('conto ainda vazio: só as notas e o parágrafo vazio para escrever', () => {
    const doc = brainstormFromSeed({ title: '', premise: 'Uma ideia.', inspiration: '', fragments: [] }, { doc: null })
    expect(doc.content).toEqual([italic('Ideia: Uma ideia.'), { type: 'paragraph' }])
  })
})
