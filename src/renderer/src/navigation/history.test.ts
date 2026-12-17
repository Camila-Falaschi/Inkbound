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

  it('abrir o mesmo livro duas vezes não repete; outro livro sim', () => {
    const dragon = { name: 'book', folderName: 'O Último Dragão', view: 'overview' } as const
    const sameDragon = { view: 'overview', folderName: 'O Último Dragão', name: 'book' } as const
    const moonfall = { name: 'book', folderName: 'Moonfall', view: 'overview' } as const

    let history = historyReducer(initialHistory(library), { type: 'navigate', route: dragon })
    history = historyReducer(history, { type: 'navigate', route: sameDragon })
    expect(history.stack).toHaveLength(2)

    history = historyReducer(history, { type: 'navigate', route: moonfall })
    expect(history.stack).toHaveLength(3)
  })

  it('trocar a tela atual não cria um passo novo: voltar pula a tela trocada', () => {
    const wall = { name: 'commonplace' } as const
    const quotes = { name: 'commonplace', kind: 'quote' } as const
    let history = historyReducer(initialHistory(library), { type: 'navigate', route: wall })
    history = historyReducer(history, { type: 'replace', route: quotes })
    expect(history.stack).toEqual([library, quotes])
    expect(historyReducer(history, { type: 'replace', route: quotes })).toBe(history)
    history = historyReducer(history, { type: 'back' })
    expect(currentRoute(history)).toEqual(library)
  })

  it('trocar pela tela de baixo só volta para ela (sem duas entradas iguais seguidas)', () => {
    const wall = { name: 'commonplace', kind: 'quote' } as const
    const reading = { name: 'commonplace-reading', kind: 'quote' } as const
    let history = historyReducer(initialHistory(library), { type: 'navigate', route: wall })
    history = historyReducer(history, { type: 'navigate', route: reading })
    history = historyReducer(history, { type: 'replace', route: wall })
    expect(history.stack).toEqual([library, wall])
  })

  it('quadro → quest → outra quest → "← Stories Board": o quadro fica uma vez só (ajuste 3)', () => {
    const board = { name: 'seeds' } as const
    let history = historyReducer(initialHistory(library), { type: 'navigate', route: board })
    history = historyReducer(history, { type: 'navigate', route: { name: 'seed-reading', seedId: 'a' } })
    // A seta → troca a quest sem criar um passo novo.
    history = historyReducer(history, { type: 'replace', route: { name: 'seed-reading', seedId: 'b' } })
    expect(history.stack).toEqual([library, board, { name: 'seed-reading', seedId: 'b' }])
    // "← Stories Board" pede o quadro com o foco na quest; o quadro então tira o pedido da rota.
    history = historyReducer(history, { type: 'replace', route: { name: 'seeds', seedId: 'b' } })
    history = historyReducer(history, { type: 'replace', route: board })
    expect(history.stack).toEqual([library, board])
  })

  it('recomeçar apaga o histórico: não dá para voltar para telas antigas', () => {
    const dragon = { name: 'book', folderName: 'O Último Dragão', view: 'overview' } as const
    let history = historyReducer(initialHistory(library), { type: 'navigate', route: dragon })
    history = historyReducer(history, { type: 'reset', route: library })

    expect(currentRoute(history)).toEqual(library)
    expect(canGoBack(history)).toBe(false)
  })

  it('não altera o estado anterior (necessário para o React perceber a mudança)', () => {
    const before = initialHistory(library)
    historyReducer(before, { type: 'navigate', route: newBook })
    expect(before.stack).toEqual([library])
  })
})
