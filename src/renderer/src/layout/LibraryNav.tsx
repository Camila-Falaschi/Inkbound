import { CommonplaceIcon, GuildIcon, LibraryIcon, PlusIcon, SeedIcon } from '../components/icons'
import { useLibraryData } from '../features/library/LibraryDataProvider'
import { useLibrary } from '../features/library/LibraryProvider'
import { useNavigation } from '../navigation/NavigationProvider'
import styles from './Sidebar.module.css'

// Seção BIBLIOTECA da sidebar do livro aberto, na ordem do design: Meus livros ·
// Stories Board · Commonplace · Guild · Novo livro. (Fora de um livro, as mesmas telas
// ficam no trilho azul, Rail.tsx.)
// A contagem ao lado só aparece quando há alguma coisa.
export function LibraryNav() {
  const { route, navigate } = useNavigation()
  const { state } = useLibrary()
  const { state: data } = useLibraryData()
  const bookCount = state.status === 'ok' ? state.entries.length : 0
  const counts = data.status === 'ok' ? data.counts : { seeds: 0, fragments: 0, names: 0 }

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
        aria-current={current('seeds')}
        onClick={() => navigate({ name: 'seeds' })}
      >
        <SeedIcon />
        <span className={styles.itemLabel}>Stories Board</span>
        {counts.seeds > 0 && <span className={styles.itemCount}>{counts.seeds}</span>}
      </button>
      <button
        type="button"
        className={styles.item}
        aria-current={current('commonplace')}
        onClick={() => navigate({ name: 'commonplace' })}
      >
        <CommonplaceIcon />
        <span className={styles.itemLabel}>Commonplace</span>
        {counts.fragments > 0 && <span className={styles.itemCount}>{counts.fragments}</span>}
      </button>
      <button type="button" className={styles.item} aria-current={current('guild')} onClick={() => navigate({ name: 'guild' })}>
        <GuildIcon />
        <span className={styles.itemLabel}>Guild</span>
        {counts.names > 0 && <span className={styles.itemCount}>{counts.names}</span>}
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
