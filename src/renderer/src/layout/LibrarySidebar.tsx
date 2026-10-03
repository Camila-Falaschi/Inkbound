import { LibraryIcon, LockIcon, LogoIcon, PlusIcon } from '../components/icons'
import styles from './Sidebar.module.css'

// Sidebar das telas da biblioteca (design: Library.dc.html).
// Só mostra o que já existe. Os itens do livro (Visão geral, Manuscrito,
// Personagens...) entram quando essas telas existirem.
// Por enquanto "Novo livro" não faz nada: a navegação entra no passo 3.
export function LibrarySidebar() {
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
        <button type="button" className={styles.item} aria-current="page">
          <LibraryIcon />
          Meus livros
        </button>
        <button type="button" className={styles.item}>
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
        <span className={styles.localText}>Seus livros ficam em uma pasta neste computador.</span>
      </div>
    </aside>
  )
}
