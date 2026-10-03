import { Button } from '../../components/Button'
import { useNavigation } from '../../navigation/NavigationProvider'
import styles from './LibraryScreen.module.css'

// Tela "Meus livros" (design: Library.dc.html), por enquanto só o estado
// vazio (design: States.dc.html). A lista de livros entra no passo 7.
export function LibraryScreen() {
  const { navigate } = useNavigation()

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Meus livros</h1>
        <p className={styles.tagline}>Suas histórias continuam suas.</p>
      </header>

      <section aria-label="Estante vazia" className={styles.empty}>
        {/* Três lombadas de livro desenhadas com CSS. */}
        <div className={styles.spines} aria-hidden="true">
          <span className={styles.spine1} />
          <span className={styles.spine2} />
          <span className={styles.spine3} />
        </div>
        <h2 className={styles.emptyTitle}>Sua estante está vazia</h2>
        <p className={styles.emptyText}>Todo livro que você começar aqui fica neste computador.</p>
        <Button onClick={() => navigate({ name: 'new-book' })}>Começar seu primeiro livro</Button>
      </section>
    </div>
  )
}
