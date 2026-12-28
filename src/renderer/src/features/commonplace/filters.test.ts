import { describe, expect, it } from 'vitest'
import type { Fragment, Tag } from '../../../../shared/library-data'
import { filterLabel, fragmentLabel, fragmentLook, matchesTag, UNTAGGED, visibleFragments, wallRoute } from './filters'

const tags: Tag[] = [
  { id: 1, name: 'Inspiração' },
  { id: 2, name: 'Poemas' }
]

const fragment = (id: string, changes: Partial<Fragment>): Fragment => ({
  id,
  kind: 'phrase',
  title: '',
  text: 'Um farol.',
  source: '',
  meaning: '',
  tagIds: [],
  createdAt: '2026-10-08T15:00:00.000Z',
  updatedAt: '2026-10-08T15:00:00.000Z',
  ...changes
})

const quote = fragment('f1', { kind: 'quote', text: 'A esperança é a coisa com penas.', source: 'Emily Dickinson', tagIds: [1, 2] })
const guide = fragment('f2', { title: 'Antes de criar', text: 'O que ele quer?\nO que esconde?' })
const word = fragment('f3', { kind: 'word', text: 'petricor', meaning: 'cheiro da chuva', tagIds: [1] })
const all = [quote, guide, word]
const ids = (filter: Parameters<typeof visibleFragments>[1], query = '') =>
  visibleFragments(all, filter, query, tags).map((item) => item.id)

describe('filtro do Commonplace (tags, ajuste 42)', () => {
  it('tudo, uma tag, ou os que não têm nenhuma', () => {
    expect(ids(null)).toEqual(['f1', 'f2', 'f3'])
    expect(ids(1)).toEqual(['f1', 'f3'])
    expect(ids(UNTAGGED)).toEqual(['f2'])
    expect(matchesTag(quote, 2)).toBe(true)
  })

  it('a busca olha título, texto, fonte, significado e tag, no mural inteiro', () => {
    expect(ids(2, 'CRIAR')).toEqual(['f2'])
    expect(ids(null, 'dickinson')).toEqual(['f1'])
    expect(ids(null, 'chuva')).toEqual(['f3'])
    expect(ids(null, 'inspiracao')).toEqual(['f1', 'f3'])
    expect(ids(null, 'dragão')).toEqual([])
  })

  it('o nome de um tipo acha os fragmentos dele', () => {
    expect(ids(null, 'citações')).toEqual(['f1'])
    expect(ids(null, 'palavra')).toEqual(['f3'])
  })

  it('as rotas deixam de fora o filtro vazio', () => {
    expect(wallRoute(null)).toEqual({ name: 'commonplace' })
    expect(wallRoute(2, 'f1')).toEqual({ name: 'commonplace', tag: 2, fragmentId: 'f1' })
    expect(wallRoute(UNTAGGED)).toEqual({ name: 'commonplace', tag: 'none' })
  })

  it('o filtro em palavras, para o fragmento aberto', () => {
    expect(filterLabel(null, '', tags)).toBe('tudo')
    expect(filterLabel(2, '', tags)).toBe('Poemas')
    expect(filterLabel(2, ' mapa ', tags)).toBe('busca “mapa”')
    expect(filterLabel(99, '', tags)).toBe('tudo')
  })
})

describe('o cartão', () => {
  it('em cima, as tags; sem nenhuma, o tipo', () => {
    expect(fragmentLabel(quote, tags)).toBe('Inspiração · Poemas')
    expect(fragmentLabel(guide, tags)).toBe('Frase')
  })

  it('cada texto com o seu jeito', () => {
    expect(fragmentLook(word, tags)).toBe('word')
    expect(fragmentLook(quote, tags)).toBe('poem')
    expect(fragmentLook(fragment('x', {}), tags)).toBe('line')
    expect(fragmentLook(guide, tags)).toBe('plain')
    expect(fragmentLook(fragment('x', { title: 'Farol' }), tags)).toBe('plain')
  })
})
