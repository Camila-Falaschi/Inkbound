import { useEffect, useState } from 'react'
import { LibraryIcon, LockIcon, LogoIcon, PlusIcon } from '../components/icons'
import { useNavigation } from '../navigation/NavigationProvider'
import styles from './Sidebar.module.css'

// Sidebar das telas da biblioteca (design: Library.dc.html).
// Só mostra o que já existe. Os itens do livro (Visão geral, Manuscrito,
// Personagens...) entram quando essas telas existirem.
export function LibrarySidebar() {
  const { route, navigate } = useNavigation()
  const [libraryLocation, setLibraryLocation] = useState<string | null>(null)

  useEffect(() => {
    void window.inkbound.getLibraryLocation().then(setLibraryLocation)
  }, [])

  // aria-current marca o item da tela atual; o CSS usa isso para destacá-lo.
  const current = (name: string) => (route.name === name ? 'page' : undefined)

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <span className={styles.brandLogo}>
          <LogoIcon size={22} />
        </span>
        <span className={styles.brandName}>Inkbound</span>
      </div>

      <nav aria-label="Biblioteca" className={styles.nav}>
        <div className={styles.label}>BIBLIOTECA</div>
        <button
          type="button"
          className={styles.item}
          aria-current={current('library')}
          onClick={() => navigate({ name: 'library' })}
        >
          <LibraryIcon />
          Meus livros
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

      <div className={styles.spacer} />

      <div className={styles.localCard}>
        <span className={styles.localTitle}>
          <LockIcon size={14} />
          Só neste computador
        </span>
        <span className={styles.localText}>Seus livros ficam em uma pasta neste computador:</span>
        {libraryLocation && <span className={styles.localPath}>{libraryLocation}</span>}
      </div>
    </aside>
  )
}
