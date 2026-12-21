import type { Book } from '../../../../shared/book'
import { BookCover } from '../../components/BookCover'
import { AlertIcon, PlusIcon } from '../../components/icons'
import { formatEditedAt, formatLanguages } from '../../lib/format'
import styles from './BookCard.module.css'

// Cartões da estante (design: Library.dc.html). Cada cartão tem 140 px de largura:
// a capa (ou o quadro tracejado) fica em pé na tábua, e o título e os detalhes, embaixo dela.

interface BookCardProps {
  folderName: string
  book: Book
  /** A imagem de capa que ela subiu (ajuste 24), se subiu. */
  coverImage?: string
  onOpen: () => void
  /** Abre o menu do livro (Abrir, Mover para a estante) neste ponto da janela. Sem: sem menu (Início). */
  onMenu?: (at: { x: number; y: number }) => void
}

export function BookCard({ folderName, book, coverImage, onOpen, onMenu }: BookCardProps) {
  return (
    <article
      className={`${styles.card} ${styles.clickable}`}
      aria-label={book.title}
      // Para Meus livros achar o cartão e pôr o foco nele (depois de mudar de estante).
      data-folder={folderName}
      // Botão direito do mouse, ou a tecla de menu (ou Shift+F10) com o livro em foco.
      onContextMenu={(event) => {
        if (!onMenu) return
        event.preventDefault()
        // Pelo teclado, o navegador dá um ponto perto do título em foco; se o
        // evento vier sem posição (0, 0), o menu abre sobre a capa.
        const fromKeyboard = event.clientX === 0 && event.clientY === 0
        const card = event.currentTarget.getBoundingClientRect()
        onMenu(fromKeyboard ? { x: card.left + 24, y: card.top + 120 } : { x: event.clientX, y: event.clientY })
      }}
    >
      <div className={styles.coverWrap}>
        <BookCover
          title={book.title}
          color={book.coverColor}
          shelf={book.shelf}
          cover={book.cover}
          image={coverImage}
        />
      </div>
      <div className={styles.meta}>
        {/* O título é um botão que cobre o cartão inteiro (ver .openButton no CSS):
            clicar em qualquer ponto abre o livro, e o Tab do teclado também chega nele. */}
        <button type="button" className={`${styles.title} ${styles.openButton}`} onClick={onOpen}>
          {book.title}
        </button>
        {/* O gênero e os idiomas numa linha; quando foi editado, na outra
            (a 140 px de largura, tudo numa linha só não cabe). */}
        <span className={styles.secondary}>
          {book.genre && (
            <>
              {book.genre}
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className={styles.badge}>{formatLanguages(book.languages)}</span>
        </span>
        <span className={styles.secondary}>{formatEditedAt(book.updatedAt)}</span>
      </div>
    </article>
  )
}

/**
 * Livro que existe na pasta, mas não pôde ser lido: aparece com o motivo.
 * Clicar leva à tela que oferece restaurar a cópia de segurança.
 */
export function UnreadableBookCard(props: { folderName: string; reason: string; onOpen: () => void }) {
  const { folderName, reason, onOpen } = props
  return (
    <article className={`${styles.card} ${styles.clickable}`} aria-label={`${folderName} (não pôde ser aberto)`}>
      <div className={`${styles.unreadableCover} ${styles.coverWrap}`}>
        <AlertIcon size={28} />
      </div>
      <div className={styles.meta}>
        <button type="button" className={`${styles.title} ${styles.openButton}`} onClick={onOpen}>
          {folderName}
        </button>
        <span className={styles.reason}>{reason}</span>
      </div>
    </article>
  )
}

/** Último cartão da estante: atalho para criar um livro. */
export function NewBookCard({ onClick }: { onClick: () => void }) {
  return (
    <div className={styles.card}>
      <button type="button" className={styles.newCard} onClick={onClick}>
        <span className={styles.newCardIcon}>
          <PlusIcon size={18} />
        </span>
        <span className={styles.newCardLabel}>Começar um novo livro</span>
      </button>
    </div>
  )
}
