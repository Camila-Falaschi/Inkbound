import { useId } from 'react'
import type { Book, LibraryEntry, Shelf as ShelfName } from '../../../../shared/book'
import { GOLD, SILVER } from '../../components/BookCover'
import { BookCard, NewBookCard, UnreadableBookCard } from './BookCard'
import { SHELF_NAMES, splitIntoRows } from './shelves'
import styles from './Shelf.module.css'

// Uma estante de Meus livros (design: Library.dc.html): a faixa com o nome e a
// quantidade de livros, e os livros em fileiras, cada fileira em pé numa tábua.
// A tábua é de madeira com um fio dourado; nos Arquivados, tudo é de prata.

interface ShelfProps {
  shelf: ShelfName
  entries: LibraryEntry[]
  /** Quantos livros cabem por fileira (medido em LibraryScreen). */
  perRow: number
  onOpen(entry: LibraryEntry): void
  /** Menu de um livro (botão direito). Livro que não pôde ser lido não tem menu. */
  onMenu(folderName: string, book: Book, at: { x: number; y: number }): void
  /** Só em Em andamento: o cartão "Começar um novo livro" no fim da estante. */
  onNewBook?: () => void
}

export function Shelf({ shelf, entries, perRow, onOpen, onMenu, onNewBook }: ShelfProps) {
  const headingId = useId()
  const silver = shelf === 'archived'
  // O cartão de novo livro ocupa um lugar na fileira, como se fosse mais um livro.
  const items: (LibraryEntry | 'new-book')[] = onNewBook ? [...entries, 'new-book'] : entries

  return (
    <section aria-labelledby={headingId} className={`${styles.shelf} ${silver ? styles.silver : ''}`}>
      <div className={styles.header}>
        <div className={styles.banner}>
          <Ribbon silver={silver} />
          <h2 id={headingId} className={styles.name}>
            {SHELF_NAMES[shelf]}
            <span className={styles.count}>{entries.length}</span>
          </h2>
        </div>
        {silver && <span className={styles.note}>Guardados, nunca apagados.</span>}
      </div>

      {splitIntoRows(items, perRow).map((row, index) => (
        <ShelfRow key={index} items={row} onOpen={onOpen} onMenu={onMenu} onNewBook={onNewBook} />
      ))}
    </section>
  )
}

interface ShelfRowProps {
  items: (LibraryEntry | 'new-book')[]
  onOpen(entry: LibraryEntry): void
  /** Sem: os livros não têm menu (a estante do Início). */
  onMenu?(folderName: string, book: Book, at: { x: number; y: number }): void
  onNewBook?: () => void
}

/** Uma fileira de livros em pé na tábua (nas estantes e no Início). */
export function ShelfRow({ items, onOpen, onMenu, onNewBook }: ShelfRowProps) {
  return (
    <div className={styles.row}>
      {items.map((item) => {
        if (item === 'new-book') return <NewBookCard key="new-book" onClick={onNewBook!} />
        const open = () => onOpen(item)
        return item.status === 'ok' ? (
          <BookCard
            key={item.folderName}
            folderName={item.folderName}
            book={item.book}
            coverImage={item.coverImage}
            onOpen={open}
            onMenu={onMenu ? (at) => onMenu(item.folderName, item.book, at) : undefined}
          />
        ) : (
          <UnreadableBookCard key={item.folderName} folderName={item.folderName} reason={item.reason} onOpen={open} />
        )
      })}
      {/* A tábua da fileira: passa por cima do pé dos livros, de ponta a ponta. */}
      <div aria-hidden="true" className={styles.plank} />
    </div>
  )
}

/**
 * A faixa de fita atrás do nome da estante: as duas pontas recortadas, a faixa
 * do meio com borda de metal (dourado ou prata) e dois fios finos.
 */
function Ribbon({ silver }: { silver: boolean }) {
  const metal = silver ? SILVER : GOLD
  // O degradê precisa de um id único na página (são até três faixas).
  const metalId = `ribbon-metal-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <svg className={styles.ribbon} width="260" height="44" viewBox="0 0 260 44" aria-hidden="true">
      <defs>
        <linearGradient id={metalId} x1="0" y1="0" x2="1" y2="1">
          {metal.stops.map((stop, index) => (
            <stop key={stop} offset={metal.offsets[index]} stopColor={stop} />
          ))}
        </linearGradient>
      </defs>
      <path className={styles.ribbonTail} d="M0 8 H22 V36 H0 L9 22 Z M260 8 H238 V36 H260 L251 22 Z" />
      {!silver && <path className={styles.ribbonFold} d="M22 36 L30 42 V36 Z M238 36 L230 42 V36 Z" />}
      <rect
        className={styles.ribbonBand}
        x="18"
        y="2"
        width="224"
        height="34"
        rx="2"
        stroke={`url(#${metalId})`}
        strokeWidth="1.6"
      />
      <path className={styles.ribbonLine} d="M26 7 H234 M26 31 H234" strokeWidth="0.6" />
    </svg>
  )
}
