import { LibraryIcon, PlusIcon } from '../components/icons'
import { useLibrary } from '../features/library/LibraryProvider'
import { useNavigation } from '../navigation/NavigationProvider'
import styles from './Sidebar.module.css'

// Seção BIBLIOTECA, igual nas duas sidebars (biblioteca e livro aberto).
export function LibraryNav() {
  const { route, navigate } = useNavigation()
  const { state } = useLibrary()
  const bookCount = state.status === 'ok' ? state.entries.length : 0

  // aria-current marca o item da tela atual; o CSS usa isso para destacá-lo.
  const current = (name: string) => (route.name === name ? 'page' : undefined)

  return (
    <nav aria-label="Biblioteca" className={styles.nav}>
      <div className={styles.label}>BIBLIOTECA</div>
      <button
        type="button"
        className={styles.item}
        aria-current={current('library')}
        onClick={() => navigate({ name: 'library' })}
      >
        <LibraryIcon />
        <span className={styles.itemLabel}>Meus livros</span>
        {bookCount > 0 && <span className={styles.itemCount}>{bookCount}</span>}
      </button>
      <button
        type="button"
        className={styles.item}
        aria-current={current('new-book')}
        onClick={() => navigate({ name: 'new-book' })}
      >
        <PlusIcon />
        Novo livro
      </button>
    </nav>
  )
}
