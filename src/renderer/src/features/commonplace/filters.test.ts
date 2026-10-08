import { describe, expect, it } from 'vitest'
import type { Fragment } from '../../../../shared/library-data'
import { filtersLabel, matchesFilters, readingRoute, wallRoute } from './filters'

const quote: Fragment = {
  id: 'f1',
  kind: 'quote',
  text: 'A esperança é a coisa com penas.',
  source: 'Emily Dickinson',
  meaning: '',
  moods: ['mar', 'saudade'],
  createdAt: '2026-10-08T15:00:00.000Z',
  updatedAt: '2026-10-08T15:00:00.000Z'
}

describe('filtros do Commonplace', () => {
  it('tipo e humor se somam; null deixa passar tudo', () => {
    expect(matchesFilters(quote, { kind: null, mood: null })).toBe(true)
    expect(matchesFilters(quote, { kind: 'quote', mood: 'mar' })).toBe(true)
    expect(matchesFilters(quote, { kind: 'phrase', mood: null })).toBe(false)
    expect(matchesFilters(quote, { kind: 'quote', mood: 'inverno' })).toBe(false)
  })

  it('as rotas deixam de fora o filtro vazio', () => {
    expect(wallRoute({ kind: null, mood: null })).toEqual({ name: 'commonplace' })
    expect(wallRoute({ kind: 'word', mood: 'mar' })).toEqual({ name: 'commonplace', kind: 'word', mood: 'mar' })
    expect(readingRoute({ kind: null, mood: 'mar' }, 'f1')).toEqual({
      name: 'commonplace-reading',
      mood: 'mar',
      fragmentId: 'f1'
    })
  })

  it('os filtros em palavras, para a leitura', () => {
    expect(filtersLabel({ kind: null, mood: null })).toBe('todos os humores')
    expect(filtersLabel({ kind: 'quote', mood: 'mar' })).toBe('citações · mar')
    expect(filtersLabel({ kind: 'music', mood: null })).toBe('músicas · todos os humores')
  })
})
