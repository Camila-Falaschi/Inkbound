import type { Book } from '../../../../shared/book'
import { BookCover } from '../../components/BookCover'
import { AlertIcon, PlusIcon } from '../../components/icons'
import { formatEditedAt, formatLanguages } from '../../lib/format'
import styles from './BookCard.module.css'

// Cartões da estante (design: Library.dc.html).
// Por enquanto não são clicáveis: abrir um livro entra no passo 8.

export function BookCard({ book }: { book: Book }) {
  return (
    <article className={styles.card} aria-label={book.title}>
      <BookCover title={book.title} color={book.coverColor} />
      <div className={styles.meta}>
        <span className={styles.title}>{book.title}</span>
        {/* A contagem de palavras entra aqui quando existir o manuscrito. */}
        {book.genre && <span className={styles.secondary}>{book.genre}</span>}
        <span className={styles.secondary}>
          {formatEditedAt(book.updatedAt)}
          <span aria-hidden="true">·</span>
          <span className={styles.badge}>{formatLanguages(book.languages)}</span>
        </span>
      </div>
    </article>
  )
}

/** Livro que existe na pasta, mas não pôde ser lido: aparece com o motivo. */
export function UnreadableBookCard({ folderName, reason }: { folderName: string; reason: string }) {
  return (
    <article className={styles.card} aria-label={`${folderName} (não pôde ser aberto)`}>
      <div className={styles.unreadableCover}>
        <AlertIcon size={28} />
      </div>
      <div className={styles.meta}>
        <span className={styles.title}>{folderName}</span>
        <span className={styles.reason}>{reason}</span>
      </div>
    </article>
  )
}

/** Último cartão da estante: atalho para criar um livro. */
export function NewBookCard({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={styles.newCard} onClick={onClick}>
      <span className={styles.newCardIcon}>
        <PlusIcon size={18} />
      </span>
      <span className={styles.newCardLabel}>Começar um novo livro</span>
    </button>
  )
}
