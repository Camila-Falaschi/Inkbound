import { describe, expect, it } from 'vitest'
import { docParagraphs } from '../../../shared/rich-text'
import { compareParagraphs, diffLists } from './diff'

// Resumo legível de uma lista de partes: "=a", "-b", "+c".
const short = (parts: { kind: string; value: string }[]) =>
  parts.map((part) => ({ same: '=', removed: '-', added: '+' })[part.kind] + part.value)

describe('diffLists', () => {
  it('iguais: tudo "same"; vazio com vazio: nada', () => {
    expect(short(diffLists(['a', 'b'], ['a', 'b']))).toEqual(['=a', '=b'])
    expect(diffLists([], [])).toEqual([])
  })

  it('acha o que saiu e o que entrou, na ordem', () => {
    expect(short(diffLists(['a', 'b', 'c', 'd'], ['a', 'c', 'x', 'd']))).toEqual(['=a', '-b', '=c', '+x', '=d'])
    expect(short(diffLists(['a'], []))).toEqual(['-a'])
    expect(short(diffLists([], ['a']))).toEqual(['+a'])
  })

  it('lista grande demais: o meio vira "saiu tudo, entrou tudo", sem travar', () => {
    const before = Array.from({ length: 2000 }, (_, i) => `x${i}`)
    const after = Array.from({ length: 2000 }, (_, i) => `y${i}`)
    const parts = diffLists(['início', ...before, 'fim'], ['início', ...after, 'fim'])
    expect(parts[0]).toEqual({ kind: 'same', value: 'início' })
    expect(parts.at(-1)).toEqual({ kind: 'same', value: 'fim' })
    expect(parts.filter((part) => part.kind === 'removed')).toHaveLength(2000)
    expect(parts.filter((part) => part.kind === 'added')).toHaveLength(2000)
  })
})

describe('compareParagraphs', () => {
  it('texto igual: nenhuma mudança', () => {
    const result = compareParagraphs(['Um.', 'Dois.'], ['Um.', 'Dois.'])
    expect(result).toEqual({
      paragraphs: [
        { kind: 'same', text: 'Um.' },
        { kind: 'same', text: 'Dois.' }
      ],
      wordsDelta: 0,
      changedParagraphs: 0
    })
  })

  it('parágrafo que entrou e parágrafo que saiu', () => {
    const result = compareParagraphs(['Fica.', 'Sai daqui.'], ['Fica.', 'Entrou agora mesmo.'])
    // Sem palavras em comum: não são "parecidos", ficam inteiros.
    expect(result.paragraphs).toEqual([
      { kind: 'same', text: 'Fica.' },
      { kind: 'removed', text: 'Sai daqui.' },
      { kind: 'added', text: 'Entrou agora mesmo.' }
    ])
    expect(result.wordsDelta).toBe(1)
    expect(result.changedParagraphs).toBe(1) // trocar um parágrafo por outro conta como um
  })

  it('parágrafo parecido: só as palavras trocadas ficam marcadas', () => {
    const result = compareParagraphs(
      ['Luna correu até o rio, o coração disparado.'],
      ['Luna andou até o rio, o coração disparado.']
    )
    expect(result.paragraphs).toHaveLength(1)
    const [changed] = result.paragraphs
    expect(changed?.kind).toBe('changed')
    if (changed?.kind !== 'changed') return
    expect(short(changed.parts)).toEqual(['=Luna ', '-correu', '+andou', '= até o rio, o coração disparado.'])
    expect(result.wordsDelta).toBe(0)
    expect(result.changedParagraphs).toBe(1)
  })

  it('conta palavras e parágrafos mudados no texto todo', () => {
    const result = compareParagraphs(['A fogueira queimou.', 'Mira esperava.'], ['A fogueira queimou tudo.', 'Mira esperava.', 'Ninguém falou nada.'])
    expect(result.wordsDelta).toBe(4)
    expect(result.changedParagraphs).toBe(2) // um mudou, um entrou
    expect(result.paragraphs.map((paragraph) => paragraph.kind)).toEqual(['changed', 'same', 'added'])
  })
})

describe('docParagraphs', () => {
  it('um texto por parágrafo, sem formatação e sem parágrafos vazios', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Era ' }, { type: 'text', text: 'Luna', marks: [{ type: 'bold' }] }] },
        { type: 'paragraph' },
        { type: 'paragraph', content: [{ type: 'text', text: 'Querida,' }, { type: 'hardBreak' }, { type: 'text', text: 'volto.' }] }
      ]
    }
    expect(docParagraphs(doc)).toEqual(['Era Luna', 'Querida,\nvolto.'])
  })
})
