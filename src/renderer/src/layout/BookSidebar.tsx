import { COVER_PALETTES } from '../components/BookCover'
import { LockIcon, OverviewIcon, SwitchIcon } from '../components/icons'
import { useOpenBook } from '../features/book/OpenBookProvider'
import { formatLanguages } from '../lib/format'
import { useNavigation } from '../navigation/NavigationProvider'
import { LibraryNav } from './LibraryNav'
import styles from './Sidebar.module.css'

// Sidebar de um livro aberto (design: Overview.dc.html / Main.dc.html).
// Só mostra o que já existe: "Manuscrito", "Personagens" etc. e a árvore
// ESTRUTURA entram quando essas partes forem construídas.
export function BookSidebar() {
  const { route, navigate } = useNavigation()
  const { folderName, state } = useOpenBook()
  const book = state.status === 'ok' ? state.overview.book : null

  return (
    <aside className={`${styles.sidebar} ${styles.bookSidebar}`}>
      {/* Livro atual. Clicar volta para a estante, onde se escolhe outro livro. */}
      <button
        type="button"
        className={styles.bookSwitcher}
        title="Trocar de livro"
        onClick={() => navigate({ name: 'library' })}
      >
        <span
          className={styles.miniCover}
          style={
            book
              ? ({
                  '--cover-bg': COVER_PALETTES[book.coverColor].background,
                  '--cover-ink': COVER_PALETTES[book.coverColor].ink
                } as React.CSSProperties)
              : undefined
          }
        >
          <span className={styles.miniCoverRule} />
        </span>
        <span className={styles.switcherText}>
          <span className={styles.switcherTitle}>{book?.title ?? folderName}</span>
          {book && (
            <span className={styles.switcherDetail}>
              {[book.genre, formatLanguages(book.languages, ' / ')].filter(Boolean).join(' · ')}
            </span>
          )}
        </span>
        <SwitchIcon />
      </button>

      <LibraryNav />

      <nav aria-label="Livro" className={styles.nav}>
        <div className={styles.label}>LIVRO</div>
        <button
          type="button"
          className={styles.item}
          aria-current={route.name === 'book' && route.view === 'overview' ? 'page' : undefined}
          onClick={() => navigate({ name: 'book', folderName, view: 'overview' })}
        >
          <OverviewIcon />
          Visão geral
        </button>
      </nav>

      <div className={styles.spacer} />

      <div className={styles.footer}>
        <LockIcon size={14} />
        Guardado neste computador
      </div>
    </aside>
  )
}
