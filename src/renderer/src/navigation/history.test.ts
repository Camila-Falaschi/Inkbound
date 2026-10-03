import { describe, expect, it } from 'vitest'
import { canGoBack, currentRoute, historyReducer, initialHistory } from './history'

const library = { name: 'library' } as const
const newBook = { name: 'new-book' } as const

describe('historyReducer', () => {
  it('começa na tela inicial, sem ter para onde voltar', () => {
    const history = initialHistory(library)
    expect(currentRoute(history)).toEqual(library)
    expect(canGoBack(history)).toBe(false)
  })

  it('navegar leva para a tela nova e permite voltar', () => {
    const history = historyReducer(initialHistory(library), { type: 'navigate', route: newBook })
    expect(currentRoute(history)).toEqual(newBook)
    expect(canGoBack(history)).toBe(true)
  })

  it('voltar retorna para a tela anterior', () => {
    let history = initialHistory(library)
    history = historyReducer(history, { type: 'navigate', route: newBook })
    history = historyReducer(history, { type: 'back' })
    expect(currentRoute(history)).toEqual(library)
    expect(canGoBack(history)).toBe(false)
  })

  it('voltar na primeira tela não faz nada', () => {
    const history = initialHistory(library)
    expect(historyReducer(history, { type: 'back' })).toBe(history)
  })

  it('navegar para a tela atual não repete a entrada no histórico', () => {
    const history = initialHistory(library)
    expect(historyReducer(history, { type: 'navigate', route: library })).toBe(history)
  })

  it('não altera o estado anterior (necessário para o React perceber a mudança)', () => {
    const before = initialHistory(library)
    historyReducer(before, { type: 'navigate', route: newBook })
    expect(before.stack).toEqual([library])
  })
})
