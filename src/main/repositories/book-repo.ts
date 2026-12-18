import type { DatabaseSync } from 'node:sqlite'
import type { Book, BookInfo, CoverColor, Language, Shelf } from '../../shared/book'

// Leitura e escrita da tabela "book". Só SQL e conversão de formato:
// as regras (validação, onde criar a pasta etc.) ficam nos services.

// Como a linha chega do SQLite: nomes em snake_case e idiomas como texto JSON.
interface BookRow {
  title: string
  genre: string
  languages: string
  cover_color: string
  shelf: string
  created_at: string
  updated_at: string
}

export function insertBook(db: DatabaseSync, info: BookInfo, now: Date): Book {
  const timestamp = now.toISOString()
  // Os ":nomes" são parâmetros: o SQLite recebe os valores separados do comando,
  // então um título com aspas ou ponto e vírgula nunca vira SQL.
  // O autor não vai no INSERT: a coluna fica com o padrão '' (o nome agora fica nas Configurações).
  db.prepare(
    `INSERT INTO book (id, title, genre, languages, cover_color, created_at, updated_at)
     VALUES (1, :title, :genre, :languages, :coverColor, :now, :now)`
  ).run({
    title: info.title,
    genre: info.genre,
    languages: JSON.stringify(info.languages),
    coverColor: info.coverColor,
    now: timestamp
  })
  // A estante não vai no INSERT: a coluna já começa em 'writing' (Em andamento).
  return { ...info, shelf: 'writing', createdAt: timestamp, updatedAt: timestamp }
}

/** Marca o livro como editado agora (ex.: ao gravar um texto), para a estante mostrar "Editado agora". */
export function touchBook(db: DatabaseSync, now: Date): void {
  db.prepare('UPDATE book SET updated_at = ? WHERE id = 1').run(now.toISOString())
}

/**
 * Põe o livro em outra estante (V4). Não conta como edição: a data de edição fica,
 * para a estante não mostrar "Editado agora" só porque o livro mudou de lugar.
 */
export function setBookShelf(db: DatabaseSync, shelf: Shelf): void {
  db.prepare('UPDATE book SET shelf = ? WHERE id = 1').run(shelf)
}

/**
 * Troca as informações do livro. A data de criação fica; a de edição vira "now".
 * O autor antigo, se houver, fica como está no arquivo (não é mais editado nem lido).
 */
export function updateBook(db: DatabaseSync, info: BookInfo, now: Date): void {
  db.prepare(
    `UPDATE book
     SET title = :title, genre = :genre, languages = :languages,
         cover_color = :coverColor, updated_at = :now
     WHERE id = 1`
  ).run({
    title: info.title,
    genre: info.genre,
    languages: JSON.stringify(info.languages),
    coverColor: info.coverColor,
    now: now.toISOString()
  })
}

export function getBook(db: DatabaseSync): Book | null {
  const row = db
    .prepare(
      `SELECT title, genre, languages, cover_color, shelf, created_at, updated_at
       FROM book WHERE id = 1`
    )
    .get() as BookRow | undefined

  if (!row) return null

  return {
    title: row.title,
    genre: row.genre,
    languages: JSON.parse(row.languages) as Language[],
    coverColor: row.cover_color as CoverColor,
    shelf: row.shelf as Shelf,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}
