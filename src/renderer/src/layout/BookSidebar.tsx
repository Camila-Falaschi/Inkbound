import { COVER_PALETTES } from '../components/BookCover'
import {
  BrainstormIcon,
  CharactersIcon,
  CommentIcon,
  LockIcon,
  ManuscriptIcon,
  NotesIcon,
  OverviewIcon,
  PlaceIcon,
  SwitchIcon,
  TimelineIcon,
  TrashIcon
} from '../components/icons'
import { useOpenBook } from '../features/book/OpenBookProvider'
import { useStructure } from '../features/manuscript/StructureProvider'
import { StructureTree } from '../features/manuscript/StructureTree'
import { formatLanguages } from '../lib/format'
import { findPath, firstSceneId } from '../lib/structure'
import { useNavigation } from '../navigation/NavigationProvider'
import { LibraryNav } from './LibraryNav'
import styles from './Sidebar.module.css'

// Sidebar de um livro aberto (design: Overview.dc.html / Main.dc.html).
// Só mostra o que já existe: "Personagens", "Linha do tempo" etc. entram
// quando essas partes forem construídas.
export function BookSidebar() {
  const { route, navigate } = useNavigation()
  const { folderName, state } = useOpenBook()
  const structure = useStructure()
  const book = state.status === 'ok' ? state.overview.book : null

  // "Manuscrito" volta para a última cena aberta (se ainda existir) ou abre a primeira do livro.
  function openManuscript() {
    const nodes = structure.state.status === 'ok' ? structure.state.nodes : []
    const last = structure.lastSceneId
    const sceneId = last && findPath(nodes, last) ? last : firstSceneId(nodes)
    navigate({ name: 'book', folderName, view: 'manuscript', sceneId })
  }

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
        {/* Na ordem em que a história acontece: primeiro as ideias, depois o livro. */}
        <button
          type="button"
          className={styles.item}
          aria-current={route.name === 'book' && route.view === 'brainstorm' ? 'page' : undefined}
          onClick={() => navigate({ name: 'book', folderName, view: 'brainstorm' })}
        >
          <BrainstormIcon />
          Brainstorm
        </button>
        <button
          type="button"
          className={styles.item}
          aria-current={route.name === 'book' && route.view === 'manuscript' ? 'page' : undefined}
          onClick={openManuscript}
        >
          <ManuscriptIcon />
          Manuscrito
        </button>
        <button
          type="button"
          className={styles.item}
          aria-current={route.name === 'book' && route.view === 'characters' ? 'page' : undefined}
          onClick={() => navigate({ name: 'book', folderName, view: 'characters' })}
        >
          <CharactersIcon />
          Personagens
        </button>
        <button
          type="button"
          className={styles.item}
          aria-current={route.name === 'book' && route.view === 'timeline' ? 'page' : undefined}
          onClick={() => navigate({ name: 'book', folderName, view: 'timeline' })}
        >
          <TimelineIcon />
          Linha do tempo
        </button>
        <button
          type="button"
          className={styles.item}
          aria-current={route.name === 'book' && route.view === 'places' ? 'page' : undefined}
          onClick={() => navigate({ name: 'book', folderName, view: 'places' })}
        >
          <PlaceIcon />
          Lugares
        </button>
        <button
          type="button"
          className={styles.item}
          aria-current={route.name === 'book' && route.view === 'notes' ? 'page' : undefined}
          onClick={() => navigate({ name: 'book', folderName, view: 'notes' })}
        >
          <NotesIcon />
          Notas
        </button>
        <button
          type="button"
          className={styles.item}
          aria-current={route.name === 'book' && route.view === 'comments' ? 'page' : undefined}
          onClick={() => navigate({ name: 'book', folderName, view: 'comments' })}
        >
          <CommentIcon size={16} />
          Comentários
        </button>
        <button
          type="button"
          className={styles.item}
          aria-current={route.name === 'book' && route.view === 'trash' ? 'page' : undefined}
          onClick={() => navigate({ name: 'book', folderName, view: 'trash' })}
        >
          <TrashIcon />
          Lixeira
        </button>
      </nav>

      <StructureTree />

      <div className={styles.spacer} />

      <div className={styles.footer}>
        <LockIcon size={14} />
        Guardado neste computador
      </div>
    </aside>
  )
}
