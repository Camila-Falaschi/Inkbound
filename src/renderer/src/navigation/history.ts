import { sameRoute, type Route } from './routes'

// Histórico de navegação: uma pilha de telas. A tela atual é a do topo.
// "navigate" empilha uma tela nova; "back" volta para a anterior.
// É uma função pura (recebe o estado e devolve o próximo, sem efeitos),
// por isso dá para testar sem abrir o app. O React a usa via useReducer.

export interface History {
  stack: Route[]
}

export type HistoryAction = { type: 'navigate'; route: Route } | { type: 'back' }

export function initialHistory(start: Route): History {
  return { stack: [start] }
}

export function currentRoute(history: History): Route {
  // A pilha nunca fica vazia: "back" não remove a primeira tela.
  return history.stack[history.stack.length - 1]!
}

export function canGoBack(history: History): boolean {
  return history.stack.length > 1
}

export function historyReducer(history: History, action: HistoryAction): History {
  switch (action.type) {
    case 'navigate':
      // Clicar de novo na tela atual não cria uma entrada repetida.
      if (sameRoute(currentRoute(history), action.route)) return history
      return { stack: [...history.stack, action.route] }

    case 'back':
      if (!canGoBack(history)) return history
      return { stack: history.stack.slice(0, -1) }
  }
}
