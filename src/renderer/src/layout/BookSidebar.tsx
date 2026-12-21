import { coverPalette } from '../components/BookCover'
import {
  BrainstormIcon,
  CharactersIcon,
  CommentIcon,
  HomeIcon,
  ImageIcon,
  LockIcon,
  ManuscriptIcon,
  NotesIcon,
  OverviewIcon,
  PanelIcon,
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
import type { BookRoute } from '../navigation/routes'
import { LibraryNav } from './LibraryNav'
import styles from './Sidebar.module.css'

// Sidebar de um livro aberto (design: Overview.dc.html / Main.dc.html).
// Recolhida (D4; Bilingual.dc.html), ela vira um trilho fino só com os ícones do livro
// e um botão para abrir de novo. Os itens ficam numa lista só, para os dois jeitos.

/** Um item do livro: a tela, o nome, o ícone e o que acontece ao clicar. */
interface BookItem {
  view: BookRoute['view']
  label: string
  icon: React.ReactNode
  onClick(): void
}

export function BookSidebar() {
  const { route, navigate } = useNavigation()
  const { folderName, state } = useOpenBook()
  const structure = useStructure()
  const book = state.status === 'ok' ? state.overview.book : null
  // A imagem de capa que ela subiu (ajuste 24): a minicapa mostra a imagem no lugar da cor.
  const coverImage = state.status === 'ok' ? state.overview.coverImages.front : undefined

  // "Manuscrito" volta para a última cena aberta (se ainda existir) ou abre a primeira do livro.
  function openManuscript() {
    const nodes = structure.state.status === 'ok' ? structure.state.nodes : []
    const last = structure.lastSceneId
    const sceneId = last && findPath(nodes, last) ? last : firstSceneId(nodes)
    navigate({ name: 'book', folderName, view: 'manuscript', sceneId })
  }

  const go = (
    view: 'overview' | 'brainstorm' | 'characters' | 'timeline' | 'places' | 'notes' | 'comments' | 'illustrations' | 'trash'
  ) =>
    () => navigate({ name: 'book', folderName, view })

  // Na ordem em que a história acontece: primeiro as ideias, depois o livro.
  const items: BookItem[] = [
    { view: 'overview', label: 'Visão geral', icon: <OverviewIcon />, onClick: go('overview') },
    { view: 'brainstorm', label: 'Brainstorm', icon: <BrainstormIcon />, onClick: go('brainstorm') },
    { view: 'manuscript', label: 'Manuscrito', icon: <ManuscriptIcon />, onClick: openManuscript },
    { view: 'characters', label: 'Personagens', icon: <CharactersIcon />, onClick: go('characters') },
    { view: 'timeline', label: 'Linha do tempo', icon: <TimelineIcon />, onClick: go('timeline') },
    { view: 'places', label: 'Lugares', icon: <PlaceIcon />, onClick: go('places') },
    { view: 'notes', label: 'Notas', icon: <NotesIcon />, onClick: go('notes') },
    { view: 'comments', label: 'Comentários', icon: <CommentIcon size={16} />, onClick: go('comments') },
    { view: 'illustrations', label: 'Ilustrações', icon: <ImageIcon />, onClick: go('illustrations') },
    { view: 'trash', label: 'Lixeira', icon: <TrashIcon />, onClick: go('trash') }
  ]
  const isCurrent = (item: BookItem) => (route.name === 'book' && route.view === item.view ? 'page' : undefined)

  if (structure.railShown) {
    return (
      <nav aria-label="Livro (recolhido)" className={styles.rail}>
        <button
          type="button"
          className={styles.railButton}
          aria-label="Abrir a sidebar"
          title="Abrir a sidebar"
          onClick={() => structure.setSidebarCollapsed(false)}
        >
          <PanelIcon />
        </button>
        <span className={styles.railDivider} aria-hidden="true" />
        {items.map((item) => (
          <button
            key={item.view}
            type="button"
            className={styles.railButton}
            aria-label={item.label}
            title={item.label}
            aria-current={isCurrent(item)}
            onClick={item.onClick}
          >
            {item.icon}
          </button>
        ))}
      </nav>
    )
  }

  return (
    <aside className={`${styles.sidebar} ${styles.bookSidebar}`}>
      {/* Início (V6): a tela que abre o app, no alto da sidebar, como no design. */}
      <button type="button" className={`${styles.item} ${styles.homeLink}`} onClick={() => navigate({ name: 'home' })}>
        <HomeIcon />
        <span className={styles.itemLabel}>Início</span>
      </button>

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
            coverImage
              ? { backgroundImage: `url("${coverImage}")` }
              : book
                ? ({
                    '--cover-bg': coverPalette(book.coverColor, book.shelf).background,
                    '--cover-ink': coverPalette(book.coverColor, book.shelf).ink
                  } as React.CSSProperties)
                : undefined
          }
        >
          {!coverImage && <span className={styles.miniCoverRule} />}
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
        {items.map((item) => (
          <button
            key={item.view}
            type="button"
            className={styles.item}
            aria-current={isCurrent(item)}
            onClick={item.onClick}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>

      <StructureTree />

      <div className={styles.spacer} />

      <div className={styles.footer}>
        <LockIcon size={14} />
        <span className={styles.footerText}>Guardado neste computador</span>
        <button
          type="button"
          className={styles.collapse}
          aria-label="Recolher a sidebar"
          title="Recolher a sidebar"
          onClick={() => structure.setSidebarCollapsed(true)}
        >
          <PanelIcon />
        </button>
      </div>
    </aside>
  )
}
