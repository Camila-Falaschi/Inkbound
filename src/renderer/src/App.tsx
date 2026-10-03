import { ToastProvider } from './components/Toast'
import { EditBookScreen } from './features/book/EditBookScreen'
import { OpenBookProvider, useOpenBook } from './features/book/OpenBookProvider'
import { OverviewScreen } from './features/book/OverviewScreen'
import { LibraryProvider } from './features/library/LibraryProvider'
import { LibraryScreen } from './features/library/LibraryScreen'
import { NewBookScreen } from './features/library/NewBookScreen'
import { AppShell } from './layout/AppShell'
import { BookSidebar } from './layout/BookSidebar'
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
    case 'book':
      // "key" faz o React criar um provider novo a cada livro aberto:
      // trocar de livro nunca mostra, nem por um instante, dados do anterior.
      return (
        <OpenBookProvider key={route.folderName} folderName={route.folderName}>
          <BookArea view={route.view} />
        </OpenBookProvider>
      )
    default:
      // Se uma rota nova for criada em routes.ts e esquecida aqui,
      // o TypeScript acusa erro nesta linha.
      return assertNever(route)
  }
}

// Área de um livro aberto: a sidebar do livro e a tela da "view" da rota.
function BookArea({ view }: { view: 'overview' | 'edit' }) {
  const { folderName, state } = useOpenBook()
  const title = state.status === 'ok' ? state.overview.book.title : folderName
  const viewTitle = view === 'overview' ? 'Visão geral' : 'Editar informações'

  return (
    <AppShell title={`${title} — ${viewTitle}`} sidebar={<BookSidebar />}>
      {view === 'overview' ? <OverviewScreen /> : <EditBookScreen />}
    </AppShell>
  )
}

function assertNever(value: never): never {
  throw new Error(`Rota sem tela: ${JSON.stringify(value)}`)
}
