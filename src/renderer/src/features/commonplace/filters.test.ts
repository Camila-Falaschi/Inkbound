import { describe, expect, it } from 'vitest'
import type { Fragment } from '../../../../shared/library-data'
import { filtersLabel, matchesFilters, readingRoute, wallRoute } from './filters'

const quote: Fragment = {
  id: 'f1',
  kind: 'quote',
  text: 'A esperança é a coisa com penas.',
  source: 'Emily Dickinson',
  meaning: '',
  createdAt: '2026-10-08T15:00:00.000Z',
  updatedAt: '2026-10-08T15:00:00.000Z'
}

describe('filtro do Commonplace', () => {
  it('o tipo filtra; null deixa passar tudo', () => {
    expect(matchesFilters(quote, { kind: null })).toBe(true)
    expect(matchesFilters(quote, { kind: 'quote' })).toBe(true)
    expect(matchesFilters(quote, { kind: 'phrase' })).toBe(false)
  })

  it('as rotas deixam de fora o filtro vazio', () => {
    expect(wallRoute({ kind: null })).toEqual({ name: 'commonplace' })
    expect(wallRoute({ kind: 'word' })).toEqual({ name: 'commonplace', kind: 'word' })
    expect(readingRoute({ kind: null }, 'f1')).toEqual({ name: 'commonplace-reading', fragmentId: 'f1' })
    expect(readingRoute({ kind: 'quote' })).toEqual({ name: 'commonplace-reading', kind: 'quote' })
  })

  it('o filtro em palavras, para a leitura', () => {
    expect(filtersLabel({ kind: null })).toBe('tudo')
    expect(filtersLabel({ kind: 'music' })).toBe('músicas')
  })
})
