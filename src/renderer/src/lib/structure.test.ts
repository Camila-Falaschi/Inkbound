import { describe, expect, it } from 'vitest'
import type { ItemKind, StructureNode, TrashSummary } from '../../../shared/manuscript'
import {
  bookChapters,
  defaultLabel,
  findPath,
  firstSceneId,
  itemLabel,
  paperLabel,
  siblingPlace,
  soleScene,
  toRoman,
  trashMessage,
  visiblePath
} from './structure'

// Monta um item de teste com o mínimo necessário.
function node(id: string, kind: ItemKind, number: number, children: StructureNode[] = [], title = ''): StructureNode {
  return { id, kind, number, title, wordCount: 0, children }
}

// Parte I → Capítulo 1 → Cenas 1 e 2 · Parte II → Capítulo 2 → Cena 1 · Capítulo 3 (fora de parte) → Cena 1
const book: StructureNode[] = [
  node('p1', 'part', 1, [node('c1', 'chapter', 1, [node('s1', 'scene', 1), node('s2', 'scene', 2)])]),
  node('p2', 'part', 2, [node('c2', 'chapter', 2, [node('s3', 'scene', 1)])]),
  node('c3', 'chapter', 3, [node('s4', 'scene', 1)])
]

describe('toRoman', () => {
  it('converte os números das partes', () => {
    expect([1, 2, 3, 4, 5, 9, 10, 14, 40, 90, 400, 1994].map(toRoman)).toEqual([
      'I',
      'II',
      'III',
      'IV',
      'V',
      'IX',
      'X',
      'XIV',
      'XL',
      'XC',
      'CD',
      'MCMXCIV'
    ])
  })
})

describe('itemLabel', () => {
  it('sem título: o nome padrão de cada tipo', () => {
    expect(itemLabel(node('p', 'part', 2))).toBe('Parte II')
    expect(itemLabel(node('c', 'chapter', 7))).toBe('Capítulo 7')
    expect(itemLabel(node('s', 'scene', 3))).toBe('Cena 3')
  })

  it('com título: parte e capítulo mantêm o número; cena mostra só o título', () => {
    expect(itemLabel(node('p', 'part', 2, [], 'A Volta'))).toBe('II. A Volta')
    expect(itemLabel(node('c', 'chapter', 7, [], 'O Começo'))).toBe('7. O Começo')
    expect(itemLabel(node('s', 'scene', 3, [], 'No mercado'))).toBe('No mercado')
  })

  it('defaultLabel ignora o título', () => {
    expect(defaultLabel(node('c', 'chapter', 7, [], 'O Começo'))).toBe('Capítulo 7')
  })
})

describe('paperLabel', () => {
  it('rótulo da folha no idioma do texto', () => {
    expect(paperLabel(node('c', 'chapter', 3), 'pt-BR')).toBe('Capítulo 3')
    expect(paperLabel(node('c', 'chapter', 3), 'en-US')).toBe('Chapter 3')
    expect(paperLabel(node('s', 'scene', 2, [], 'No mercado'), 'en-US')).toBe('Scene 2') // sem o título
    expect(paperLabel(node('p', 'part', 4), 'en-US')).toBe('Part IV')
  })
})

describe('findPath', () => {
  it('devolve o caminho da raiz até o item', () => {
    expect(findPath(book, 's2')?.map((item) => item.id)).toEqual(['p1', 'c1', 's2'])
    expect(findPath(book, 's4')?.map((item) => item.id)).toEqual(['c3', 's4'])
    expect(findPath(book, 'p2')?.map((item) => item.id)).toEqual(['p2'])
  })

  it('null quando o item não está na árvore', () => {
    expect(findPath(book, 'sumiu')).toBeNull()
    expect(findPath([], 's1')).toBeNull()
  })
})

describe('cenas escondidas', () => {
  it('soleScene: só capítulo com exatamente uma cena esconde a cena', () => {
    expect(soleScene(book[1]!.children[0]!)?.id).toBe('s3') // c2: uma cena
    expect(soleScene(book[0]!.children[0]!)).toBeNull() // c1: duas cenas
    expect(soleScene(node('c', 'chapter', 9))).toBeNull() // sem cenas
    expect(soleScene(book[1]!)).toBeNull() // parte com um capítulo só não esconde nada
  })

  it('visiblePath: tira a cena escondida do caminho', () => {
    expect(visiblePath(findPath(book, 's3')!).map((item) => item.id)).toEqual(['p2', 'c2'])
    expect(visiblePath(findPath(book, 's4')!).map((item) => item.id)).toEqual(['c3'])
    expect(visiblePath(findPath(book, 's2')!).map((item) => item.id)).toEqual(['p1', 'c1', 's2'])
    expect(visiblePath(findPath(book, 'c2')!).map((item) => item.id)).toEqual(['p2', 'c2'])
  })
})

describe('firstSceneId', () => {
  it('a primeira cena na ordem de leitura', () => {
    expect(firstSceneId(book)).toBe('s1')
    expect(firstSceneId([node('p', 'part', 1), ...book.slice(1)])).toBe('s3') // pula a parte vazia
  })

  it('null quando não há cenas', () => {
    expect(firstSceneId([])).toBeNull()
    expect(firstSceneId([node('p', 'part', 1)])).toBeNull()
  })
})

describe('siblingPlace', () => {
  it('diz se o item é o primeiro ou o último entre os irmãos', () => {
    expect(siblingPlace(book, 's1')).toEqual({ isFirst: true, isLast: false })
    expect(siblingPlace(book, 's2')).toEqual({ isFirst: false, isLast: true })
    expect(siblingPlace(book, 's3')).toEqual({ isFirst: true, isLast: true })
    expect(siblingPlace(book, 'p1')).toEqual({ isFirst: true, isLast: false })
    expect(siblingPlace(book, 'c3')).toEqual({ isFirst: false, isLast: true })
    expect(siblingPlace(book, 'sumiu')).toBeNull()
  })
})

describe('trashMessage', () => {
  const pt = (words: number) => ({ language: 'pt-BR' as const, words })
  const en = (words: number) => ({ language: 'en-US' as const, words })
  const summary = (
    chapters: number,
    scenes: number,
    wordsByLanguage: TrashSummary['wordsByLanguage'] = [pt(5230)]
  ): TrashSummary => ({ chapters, scenes, wordsByLanguage })

  it('sem texto: null (sai sem pedir confirmação)', () => {
    expect(trashMessage(node('c', 'chapter', 3), summary(1, 2, []), ['pt-BR'])).toBeNull()
  })

  it('capítulo: cenas só quando são mais de uma', () => {
    expect(trashMessage(node('c', 'chapter', 3), summary(1, 2), ['pt-BR'])).toBe('Ele tem 2 cenas e 5.230 palavras.')
    expect(trashMessage(node('c', 'chapter', 3), summary(1, 1), ['pt-BR'])).toBe('Ele tem 5.230 palavras.')
  })

  it('parte e cena', () => {
    expect(trashMessage(node('p', 'part', 1), summary(3, 7, [pt(12040)]), ['pt-BR'])).toBe(
      'Ela tem 3 capítulos e 12.040 palavras.'
    )
    expect(trashMessage(node('s', 'scene', 2), summary(0, 1, [pt(1)]), ['pt-BR'])).toBe('Ela tem 1 palavra.')
  })

  it('livro com dois idiomas: diz o idioma de cada número', () => {
    expect(trashMessage(node('c', 'chapter', 3), summary(1, 1, [pt(5230), en(4980)]), ['pt-BR', 'en-US'])).toBe(
      'Ele tem 5.230 palavras em português e 4.980 em inglês.'
    )
    expect(trashMessage(node('c', 'chapter', 3), summary(1, 2, [pt(5230), en(4980)]), ['pt-BR', 'en-US'])).toBe(
      'Ele tem 2 cenas, com 5.230 palavras em português e 4.980 em inglês.'
    )
    expect(trashMessage(node('c', 'chapter', 3), summary(1, 1, [en(80)]), ['pt-BR', 'en-US'])).toBe(
      'Ele tem 80 palavras em inglês.'
    )
  })

  it('texto num idioma que saiu do livro também aparece, com o nome do idioma', () => {
    expect(trashMessage(node('s', 'scene', 1), summary(0, 1, [en(7)]), ['pt-BR'])).toBe('Ela tem 7 palavras em inglês.')
  })
})

describe('bookChapters', () => {
  it('os capítulos na ordem de leitura, dentro e fora das partes, sem as cenas', () => {
    expect(bookChapters(book).map((item) => item.id)).toEqual(['c1', 'c2', 'c3'])
    expect(bookChapters([])).toEqual([])
  })
})
