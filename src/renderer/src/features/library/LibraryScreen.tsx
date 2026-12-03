import { useEffect } from 'react'
import { Button } from '../../components/Button'
import { PlusIcon } from '../../components/icons'
import { useNavigation } from '../../navigation/NavigationProvider'
import { FragmentOfTheDay } from '../commonplace/FragmentOfTheDay'
import { AppearanceSection } from './AppearanceSection'
import { GrammarSection } from './GrammarSection'
import { BookCard, NewBookCard, UnreadableBookCard } from './BookCard'
import { useLibrary } from './LibraryProvider'
import styles from './LibraryScreen.module.css'

// Tela "Meus livros" (design: Library.dc.html e estado vazio em States.dc.html).
export function LibraryScreen() {
  const { navigate } = useNavigation()
  const { state, reload } = useLibrary()
  const openNewBook = () => navigate({ name: 'new-book' })

  // Lê a lista de novo sempre que a estante aparece: escrever num livro muda
  // o "Editado há…" e a ordem dos cartões (o mais recente primeiro).
  useEffect(() => {
    void reload()
  }, [reload])

  const hasBooks = state.status === 'ok' && state.entries.length > 0

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1 className={styles.title}>Meus livros</h1>
          <p className={styles.tagline}>Suas histórias continuam suas.</p>
        </div>
        {/* Regra do design: um botão principal por tela. Na estante vazia, ele fica no centro. */}
        {hasBooks && (
          <Button onClick={openNewBook}>
            <span className={styles.buttonContent}>
              <PlusIcon size={15} />
              Novo livro
            </span>
          </Button>
        )}
      </header>

      {/* O fragmento do dia (só aparece quando há fragmentos no Commonplace). */}
      <FragmentOfTheDay />

      {/* Enquanto carrega (é rápido), mostra só o título, sem piscar o estado vazio. */}

      {state.status === 'failed' && (
        <section role="alert" className={styles.failure}>
          <p>Não foi possível ler a biblioteca. {state.message}</p>
          <Button variant="secondary" onClick={() => void reload()}>
            Tentar de novo
          </Button>
        </section>
      )}

      {state.status === 'ok' && state.entries.length === 0 && (
        <section aria-label="Estante vazia" className={styles.empty}>
          {/* Três lombadas de livro desenhadas com CSS. */}
          <div className={styles.spines} aria-hidden="true">
            <span className={styles.spine1} />
            <span className={styles.spine2} />
            <span className={styles.spine3} />
          </div>
          <h2 className={styles.emptyTitle}>Sua estante está vazia</h2>
          <p className={styles.emptyText}>Todo livro que você começar aqui fica neste computador.</p>
          <Button onClick={openNewBook}>Começar seu primeiro livro</Button>
        </section>
      )}

      {hasBooks && (
        <section aria-label="Estante" className={styles.shelf}>
          {state.entries.map((entry) => {
            const open = () => navigate({ name: 'book', folderName: entry.folderName, view: 'overview' })
            return entry.status === 'ok' ? (
              <BookCard key={entry.folderName} book={entry.book} onOpen={open} />
            ) : (
              <UnreadableBookCard
                key={entry.folderName}
                folderName={entry.folderName}
                reason={entry.reason}
                onOpen={open}
              />
            )
          })}
          <NewBookCard onClick={openNewBook} />
        </section>
      )}

      {/* O tema e a cor de destaque do app (D6). */}
      <AppearanceSection />
      {/* O corretor gramatical (G1): instalado? ligado? e um teste. */}
      <GrammarSection />
    </div>
  )
}
