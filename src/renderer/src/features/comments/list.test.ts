import { describe, expect, it } from 'vitest'
import type { BookCommentEntry, CommentKind } from '../../../../shared/comments'
import type { StructureNode } from '../../../../shared/manuscript'
import { chapterHeading, commentWhere, filterComments, groupByChapter } from './list'

function node(kind: StructureNode['kind'], id: string, number: number, children: StructureNode[] = [], title = ''): StructureNode {
  return { id, kind, title, number, wordCount: 0, children }
}

// Capítulo 1 (com duas cenas) solto; Capítulo 2 (uma cena só, escondida) dentro da Parte I.
const nodes: StructureNode[] = [
  node('chapter', 'cap1', 1, [node('scene', 'c1a', 1), node('scene', 'c1b', 2, [], 'O Mercado')], 'O Começo'),
  node('part', 'parte1', 1, [node('chapter', 'cap2', 2, [node('scene', 'c2a', 1)])])
]

let counter = 0
function comment(sceneId: string, offset: number | null, extra: Partial<BookCommentEntry> = {}): BookCommentEntry {
  counter += 1
  // Um minuto depois do anterior: a ordem de criação é a ordem em que foram feitos aqui.
  const createdAt = new Date(Date.UTC(2026, 10, 1, 10, counter)).toISOString()
  return {
    id: `id${counter}`,
    sceneId,
    language: 'pt-BR',
    kind: 'general' as CommentKind,
    body: 'Um comentário.',
    quote: 'Um trecho.',
    createdAt,
    updatedAt: createdAt,
    resolvedAt: null,
    place: offset === null ? null : { paragraph: 1, offset },
    ...extra
  }
}

describe('filtrar os comentários', () => {
  const open = comment('c1a', 0, { kind: 'music', body: 'Um violoncelo aqui.' })
  const resolved = comment('c1a', 5, { resolvedAt: '2026-11-06T10:00:00.000Z' })
  const research = comment('c2a', 0, { kind: 'research', quote: 'os sinos do observatório' })

  it('pela aba', () => {
    expect(filterComments([open, resolved, research], { resolved: false, kind: null, search: '' })).toEqual([open, research])
    expect(filterComments([open, resolved, research], { resolved: true, kind: null, search: '' })).toEqual([resolved])
  })

  it('pelo tipo', () => {
    expect(filterComments([open, research], { resolved: false, kind: 'research', search: '' })).toEqual([research])
  })

  it('pela busca, no comentário ou no trecho, sem maiúsculas nem acentos', () => {
    const filters = { resolved: false, kind: null }
    expect(filterComments([open, research], { ...filters, search: 'VIOLONCELO' })).toEqual([open])
    expect(filterComments([open, research], { ...filters, search: 'observatorio' })).toEqual([research])
    expect(filterComments([open, research], { ...filters, search: '   ' })).toEqual([open, research])
  })
})

describe('agrupar por capítulo', () => {
  it('na ordem do livro e do texto; sem o trecho, no fim da cena', () => {
    const late = comment('c2a', 3)
    const lost = comment('c1a', null)
    const second = comment('c1a', 40)
    const first = comment('c1a', 2)
    const otherScene = comment('c1b', 0)

    const groups = groupByChapter([late, lost, second, first, otherScene], nodes)
    expect(groups.map((group) => group.chapter?.id)).toEqual(['cap1', 'cap2'])
    expect(groups[0]?.items.map((item) => item.comment)).toEqual([first, second, lost, otherScene])
    expect(groups[1]?.items.map((item) => item.comment)).toEqual([late])
  })

  it('a cena só aparece quando o capítulo tem mais de uma', () => {
    const groups = groupByChapter([comment('c1b', 0), comment('c2a', 0)], nodes)
    expect(groups.map((group) => group.items[0]?.showScene)).toEqual([true, false])
    expect(groups[0]?.items[0]?.scene?.id).toBe('c1b')
  })

  it('cena fora da árvore vai para um grupo sem capítulo, no fim', () => {
    const groups = groupByChapter([comment('sumiu', 0), comment('c1a', 0)], nodes)
    expect(groups.map((group) => group.chapter?.id ?? null)).toEqual(['cap1', null])
  })
})

describe('nomes', () => {
  it('título do grupo', () => {
    expect(chapterHeading(nodes[0] ?? null)).toBe('Capítulo 1 · O Começo')
    expect(chapterHeading(nodes[1]?.children[0] ?? null)).toBe('Capítulo 2')
  })

  it('onde está o comentário', () => {
    expect(commentWhere(comment('c1a', 0, { place: { paragraph: 3, offset: 0 } }), nodes)).toBe(
      'Capítulo 1 · Cena 1 · parágrafo 3'
    )
    expect(commentWhere(comment('c1b', 0), nodes)).toBe('Capítulo 1 · O Mercado · parágrafo 1')
    expect(commentWhere(comment('c2a', null), nodes)).toBe('Capítulo 2 · o trecho não está mais no texto')
  })
})
