import type { LibraryEntry, Shelf } from '../../../../shared/book'

// As três estantes de Meus livros (V4, design: Library.dc.html).

export const SHELF_NAMES: Record<Shelf, string> = {
  writing: 'Em andamento',
  completed: 'Concluídos',
  archived: 'Arquivados'
}

/**
 * Separa os livros por estante, sem mudar a ordem (o editado por último vem primeiro).
 * Um livro que não pôde ser lido fica em Em andamento: não dá para saber a estante
 * dele, e ali ele não passa despercebido.
 */
export function groupByShelf(entries: LibraryEntry[]): Record<Shelf, LibraryEntry[]> {
  const groups: Record<Shelf, LibraryEntry[]> = { writing: [], completed: [], archived: [] }
  for (const entry of entries) {
    groups[entry.status === 'ok' ? entry.book.shelf : 'writing'].push(entry)
  }
  return groups
}

// Medidas da prateleira, iguais às do design: livros de 140 px de largura, 40 px
// entre eles e 28 px nas pontas. O CSS (Shelf.module.css) usa os mesmos números.
const BOOK_WIDTH = 140
const BOOK_GAP = 40
const SHELF_PADDING = 28

/** Quantos livros cabem numa prateleira desta largura (sempre pelo menos um). */
export function booksPerRow(width: number): number {
  const fit = Math.floor((width - 2 * SHELF_PADDING + BOOK_GAP) / (BOOK_WIDTH + BOOK_GAP))
  return Math.max(1, fit)
}

/** Divide a lista em fileiras de até `size` itens. */
export function splitIntoRows<T>(items: T[], size: number): T[][] {
  const rows: T[][] = []
  for (let start = 0; start < items.length; start += size) {
    rows.push(items.slice(start, start + size))
  }
  return rows
}
