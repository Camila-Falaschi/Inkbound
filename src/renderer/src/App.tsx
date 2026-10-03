import { LibraryScreen } from './features/library/LibraryScreen'
import { AppShell } from './layout/AppShell'
import { LibrarySidebar } from './layout/LibrarySidebar'
import { useThemeShortcut } from './lib/useThemeShortcut'

export function App() {
  useThemeShortcut()

  return (
    <AppShell title="Biblioteca" sidebar={<LibrarySidebar />}>
      <LibraryScreen />
    </AppShell>
  )
}
