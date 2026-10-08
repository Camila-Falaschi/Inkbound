import { createContext, useContext, useEffect, useMemo, useReducer } from 'react'
import { canGoBack, currentRoute, historyReducer, initialHistory } from './history'
import type { Route } from './routes'

interface Navigation {
  route: Route
  navigate(route: Route): void
  back(): void
  /** Troca a tela atual por outra sem criar um passo no histórico (ex.: mudar um filtro). */
  replace(route: Route): void
  /** Vai para uma tela e esquece o histórico anterior. */
  reset(route: Route): void
  canGoBack: boolean
}

const NavigationContext = createContext<Navigation | null>(null)

// Guarda o histórico de telas e o entrega a qualquer componente via useNavigation().
// Não usa a URL nem o histórico do navegador: num app desktop não existe barra de
// endereço, e a navegação do Chromium fica bloqueada por segurança (security.ts).
export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [history, dispatch] = useReducer(historyReducer, { name: 'library' }, initialHistory)

  // Alt+← volta para a tela anterior (atalho do design).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey && event.key === 'ArrowLeft') {
        event.preventDefault()
        dispatch({ type: 'back' })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const value = useMemo<Navigation>(
    () => ({
      route: currentRoute(history),
      navigate: (route) => dispatch({ type: 'navigate', route }),
      back: () => dispatch({ type: 'back' }),
      replace: (route) => dispatch({ type: 'replace', route }),
      reset: (route) => dispatch({ type: 'reset', route }),
      canGoBack: canGoBack(history)
    }),
    [history]
  )

  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>
}

export function useNavigation(): Navigation {
  const navigation = useContext(NavigationContext)
  if (!navigation) throw new Error('useNavigation precisa estar dentro de <NavigationProvider>')
  return navigation
}
