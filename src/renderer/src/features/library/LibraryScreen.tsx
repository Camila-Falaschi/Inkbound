import { useEffect, useState } from 'react'
import { SHELVES, type Book, type Shelf as ShelfName } from '../../../../shared/book'
import { Button } from '../../components/Button'
import { PlusIcon } from '../../components/icons'
import { Menu } from '../../components/Menu'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { FragmentOfTheDay } from '../commonplace/FragmentOfTheDay'
import { useLibrary } from './LibraryProvider'
import styles from './LibraryScreen.module.css'
import { Shelf } from './Shelf'
import { groupByShelf, SHELF_NAMES } from './shelves'
import { useBooksPerRow } from './useBooksPerRow'

// Tela "Meus livros" (design: Library.dc.html e estado vazio em States.dc.html).
// Os livros ficam em quatro estantes: Em destaque, Em andamento (sempre aparece, com o
// cartão de novo livro no fim), Concluídos e Arquivados (as outras, só quando têm livros).
export function LibraryScreen() {
  const { navigate } = useNavigation()
  const { state, reload } = useLibrary()
  const showToast = useToast()
  const openNewBook = () => navigate({ name: 'new-book' })
  const openBook = (entry: { folderName: string }) =>
    navigate({ name: 'book', folderName: entry.folderName, view: 'overview' })

  // O menu de um livro, aberto pelo botão direito (só um de cada vez).
  const [menu, setMenu] = useState<{ folderName: string; book: Book; at: { x: number; y: number } } | null>(
    null
  )

  // Depois de mudar de estante, o cartão do livro é desenhado de novo na outra
  // estante, e o foco se perderia: ele vai para o livro, sem rolar a tela.
  const [focusBook, setFocusBook] = useState<string | null>(null)
  useEffect(() => {
    if (!focusBook) return
    const card = document.querySelector(`[data-folder="${CSS.escape(focusBook)}"]`)
    card?.querySelector('button')?.focus({ preventScroll: true })
    setFocusBook(null)
  }, [focusBook])

  // Muda o livro de estante e avisa, com "Desfazer" (que o devolve, sem outro Desfazer).
  async function moveToShelf(folderName: string, title: string, from: ShelfName, to: ShelfName, canUndo = true) {
    if (from === to) return
    const result = await window.inkbound.moveBookToShelf(folderName, to)
    if (result.status === 'failed') {
      showToast(`Não foi possível mudar o livro de estante. ${result.message}`, { tone: 'error' })
      return
    }
    await reload()
    setFocusBook(folderName)
    const name = title.trim() || 'Sem título'
    showToast(
      `“${name}” foi para ${SHELF_NAMES[to]}.`,
      canUndo
        ? { action: { label: 'Desfazer', onClick: () => void moveToShelf(folderName, title, to, from, false) } }
        : undefined
    )
  }

  // A área das estantes é medida para saber quantos livros cabem por fileira.
  const [shelvesElement, setShelvesElement] = useState<HTMLDivElement | null>(null)
  const perRow = useBooksPerRow(shelvesElement)

  // Lê a lista de novo sempre que a estante aparece: escrever num livro muda
  // o "Editado há…" e a ordem dos cartões (o mais recente primeiro).
  useEffect(() => {
    void reload()
  }, [reload])

  const hasBooks = state.status === 'ok' && state.entries.length > 0
  const shelves = hasBooks ? groupByShelf(state.entries) : null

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

      {shelves && (
        <div ref={setShelvesElement} className={styles.shelves}>
          {SHELVES.map((shelf) => {
            const entries = shelves[shelf]
            if (shelf !== 'writing' && entries.length === 0) return null
            return (
              <Shelf
                key={shelf}
                shelf={shelf}
                entries={entries}
                perRow={perRow}
                onOpen={openBook}
                onMenu={(folderName, book, at) => setMenu({ folderName, book, at })}
                onNewBook={shelf === 'writing' ? openNewBook : undefined}
              />
            )
          })}
        </div>
      )}

      {menu && (
        <Menu
          label={`Opções do livro ${menu.book.title}`}
          at={menu.at}
          onClose={() => setMenu(null)}
          items={[
            { label: 'Abrir', onSelect: () => openBook(menu) },
            'separator',
            {
              group: 'Mover para a estante',
              items: SHELVES.map((shelf) => ({
                label: SHELF_NAMES[shelf],
                checked: shelf === menu.book.shelf,
                onSelect: () => void moveToShelf(menu.folderName, menu.book.title, menu.book.shelf, shelf)
              }))
            }
          ]}
        />
      )}
    </div>
  )
}
