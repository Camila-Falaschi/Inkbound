import { ToastProvider } from './components/Toast'
import { LibraryProvider } from './features/library/LibraryProvider'
import { LibraryScreen } from './features/library/LibraryScreen'
import { NewBookScreen } from './features/library/NewBookScreen'
import { AppShell } from './layout/AppShell'
import { LibrarySidebar } from './layout/LibrarySidebar'
import { useThemeShortcut } from './lib/useThemeShortcut'
import { NavigationProvider, useNavigation } from './navigation/NavigationProvider'

export function App() {
  useThemeShortcut()

  return (
    <NavigationProvider>
      <ToastProvider>
        <LibraryProvider>
          <CurrentScreen />
        </LibraryProvider>
      </ToastProvider>
    </NavigationProvider>
  )
}

// Escolhe a tela de acordo com a rota atual.
function CurrentScreen() {
  const { route } = useNavigation()

  switch (route.name) {
    case 'library':
      return (
        <AppShell title="Biblioteca" sidebar={<LibrarySidebar />}>
          <LibraryScreen />
        </AppShell>
      )
    case 'new-book':
      return (
        <AppShell title="Novo livro" sidebar={<LibrarySidebar />}>
          <NewBookScreen />
        </AppShell>
      )
    default:
      // Se uma rota nova for criada em routes.ts e esquecida aqui,
      // o TypeScript acusa erro nesta linha.
      return assertNever(route)
  }
}

function assertNever(value: never): never {
  throw new Error(`Rota sem tela: ${JSON.stringify(value)}`)
}
