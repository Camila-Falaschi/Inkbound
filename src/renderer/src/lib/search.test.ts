import { describe, expect, it } from 'vitest'
import { matchesSearch, searchKey } from './search'

describe('busca sem maiúsculas nem acentos', () => {
  it('achata o texto', () => {
    expect(searchKey('Saudade, ÂNIMO — Coração')).toBe('saudade, animo — coracao')
  })

  it('acha ignorando maiúsculas e acentos, nos dois lados', () => {
    expect(matchesSearch('O cheiro da chuva na terra seca', 'CHUVA')).toBe(true)
    expect(matchesSearch('Violoncelo, só três notas', 'tres')).toBe(true)
    expect(matchesSearch('petricor', 'pétri')).toBe(true)
    expect(matchesSearch('petricor', 'mar')).toBe(false)
  })

  it('busca vazia não acha nada', () => {
    expect(matchesSearch('qualquer texto', '')).toBe(false)
    expect(matchesSearch('qualquer texto', '   ')).toBe(false)
  })
})
