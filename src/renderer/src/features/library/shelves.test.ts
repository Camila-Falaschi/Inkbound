import { describe, expect, it } from 'vitest'
import { DEFAULT_COVER_DESIGN, type Book, type LibraryEntry, type Shelf } from '../../../../shared/book'
import { booksPerRow, groupByShelf, splitIntoRows } from './shelves'

function entry(folderName: string, shelf: Shelf): LibraryEntry {
  const book: Book = {
    title: folderName,
    genre: '',
    languages: ['pt-BR'],
    coverColor: 'clay',
    cover: DEFAULT_COVER_DESIGN,
    synopsis: {},
    shelf,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z'
  }
  return { status: 'ok', folderName, book }
}

describe('groupByShelf', () => {
  it('põe cada livro na sua estante, sem mudar a ordem', () => {
    const groups = groupByShelf([
      entry('a', 'archived'),
      entry('b', 'writing'),
      entry('c', 'completed'),
      entry('d', 'writing'),
      entry('e', 'featured')
    ])
    expect(groups.featured.map((item) => item.folderName)).toEqual(['e'])
    expect(groups.writing.map((item) => item.folderName)).toEqual(['b', 'd'])
    expect(groups.completed.map((item) => item.folderName)).toEqual(['c'])
    expect(groups.archived.map((item) => item.folderName)).toEqual(['a'])
  })

  it('livro que não pôde ser lido fica em Em andamento', () => {
    const groups = groupByShelf([{ status: 'unreadable', folderName: 'x', reason: 'Arquivo estragado.' }])
    expect(groups.writing.map((item) => item.folderName)).toEqual(['x'])
    expect(groups.completed).toEqual([])
    expect(groups.archived).toEqual([])
  })
})

describe('booksPerRow', () => {
  it('conta os livros de 140 px com 40 px entre eles e 28 px nas pontas', () => {
    // 4 livros: 28 + 4 × 140 + 3 × 40 + 28 = 736 px
    expect(booksPerRow(736)).toBe(4)
    expect(booksPerRow(735)).toBe(3)
    expect(booksPerRow(916)).toBe(5)
  })

  it('sempre cabe pelo menos um, mesmo numa largura muito pequena (ou 0)', () => {
    expect(booksPerRow(100)).toBe(1)
    expect(booksPerRow(0)).toBe(1)
  })
})

describe('splitIntoRows', () => {
  it('divide em fileiras; a última fica com o que sobrar', () => {
    expect(splitIntoRows([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
    expect(splitIntoRows([1, 2], 3)).toEqual([[1, 2]])
    expect(splitIntoRows([], 3)).toEqual([])
  })
})
