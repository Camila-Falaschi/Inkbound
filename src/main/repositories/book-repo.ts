import type { DatabaseSync } from 'node:sqlite'
import {
  COVER_ARTS,
  COVER_BOTTOMS,
  COVER_FRAMES,
  COVER_TOPS,
  DEFAULT_COVER_DESIGN,
  LANGUAGES,
  type Book,
  type BookInfo,
  type CoverColor,
  type CoverDesign,
  type Language,
  type Shelf,
  type Synopsis
} from '../../shared/book'

// Leitura e escrita da tabela "book" (e da sinopse, em "book_synopsis"). Só SQL e conversão de formato:
// as regras (validação, onde criar a pasta etc.) ficam nos services.

// Como a linha chega do SQLite: nomes em snake_case e idiomas como texto JSON.
interface BookRow {
  title: string
  genre: string
  languages: string
  cover_color: string
  cover_art: string
  cover_frame: string
  cover_top: string
  cover_bottom: string
  shelf: string
  featured: number
  created_at: string
  updated_at: string
}

export function insertBook(db: DatabaseSync, info: BookInfo, now: Date): Book {
  const timestamp = now.toISOString()
  const cover = info.cover ?? DEFAULT_COVER_DESIGN
  // Os ":nomes" são parâmetros: o SQLite recebe os valores separados do comando,
  // então um título com aspas ou ponto e vírgula nunca vira SQL.
  // O autor não vai no INSERT: a coluna fica com o padrão '' (o nome agora fica nas Configurações).
  db.prepare(
    `INSERT INTO book (id, title, genre, languages, cover_color, cover_art, cover_frame, cover_top,
                       cover_bottom, created_at, updated_at)
     VALUES (1, :title, :genre, :languages, :coverColor, :coverArt, :coverFrame, :coverTop,
             :coverBottom, :now, :now)`
  ).run({
    title: info.title,
    genre: info.genre,
    languages: JSON.stringify(info.languages),
    coverColor: info.coverColor,
    ...coverParams(cover),
    now: timestamp
  })
  if (info.synopsis) saveSynopsis(db, info.synopsis, now)
  // A estante não vai no INSERT: a coluna já começa em 'writing' (Em andamento).
  return { ...info, cover, synopsis: getSynopsis(db), shelf: 'writing', createdAt: timestamp, updatedAt: timestamp }
}

/** Marca o livro como editado agora (ex.: ao gravar um texto), para a estante mostrar "Editado agora". */
export function touchBook(db: DatabaseSync, now: Date): void {
  db.prepare('UPDATE book SET updated_at = ? WHERE id = 1').run(now.toISOString())
}

/**
 * Põe o livro em outra estante (V4). Não conta como edição: a data de edição fica,
 * para a estante não mostrar "Editado agora" só porque o livro mudou de lugar.
 * No arquivo, Em destaque é um livro em andamento com featured = 1 (migração 024).
 */
export function setBookShelf(db: DatabaseSync, shelf: Shelf): void {
  const featured = shelf === 'featured'
  db.prepare('UPDATE book SET shelf = ?, featured = ? WHERE id = 1').run(featured ? 'writing' : shelf, featured ? 1 : 0)
}

/**
 * Troca as informações do livro. A data de criação fica; a de edição vira "now".
 * O autor antigo, se houver, fica como está no arquivo (não é mais editado nem lido).
 * Sem "cover", os enfeites ficam como estão; o mesmo para a sinopse.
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
  if (info.cover) {
    db.prepare(
      `UPDATE book
       SET cover_art = :coverArt, cover_frame = :coverFrame, cover_top = :coverTop,
           cover_bottom = :coverBottom
       WHERE id = 1`
    ).run(coverParams(info.cover))
  }
  if (info.synopsis) saveSynopsis(db, info.synopsis, now)
}

/** Grava a sinopse dos idiomas dados (texto vazio: tira a linha). Os outros idiomas ficam. */
function saveSynopsis(db: DatabaseSync, synopsis: Synopsis, now: Date): void {
  for (const language of LANGUAGES) {
    const text = synopsis[language]
    if (text === undefined) continue
    if (text === '') {
      db.prepare('DELETE FROM book_synopsis WHERE language = ?').run(language)
      continue
    }
    db.prepare(
      `INSERT INTO book_synopsis (language, text, updated_at) VALUES (:language, :text, :now)
       ON CONFLICT (language) DO UPDATE SET text = :text, updated_at = :now WHERE text <> :text`
    ).run({ language, text, now: now.toISOString() })
  }
}

function getSynopsis(db: DatabaseSync): Synopsis {
  const rows = db.prepare('SELECT language, text FROM book_synopsis').all() as { language: Language; text: string }[]
  return Object.fromEntries(rows.map((row) => [row.language, row.text]))
}

function coverParams(cover: CoverDesign): Record<string, string> {
  return {
    coverArt: cover.art,
    coverFrame: cover.frame,
    coverTop: cover.top,
    coverBottom: cover.bottom
  }
}

/**
 * Os enfeites como estão no arquivo. Um nome desconhecido (não deveria acontecer: o
 * library-service só grava os conhecidos) vira o da combinação padrão, em vez de quebrar a capa.
 */
function coverFromRow(row: BookRow): CoverDesign {
  const pick = <T extends string>(options: readonly T[], value: string, fallback: T): T =>
    options.find((option) => option === value) ?? fallback
  return {
    art: pick(COVER_ARTS, row.cover_art, DEFAULT_COVER_DESIGN.art),
    frame: pick(COVER_FRAMES, row.cover_frame, DEFAULT_COVER_DESIGN.frame),
    top: pick(COVER_TOPS, row.cover_top, DEFAULT_COVER_DESIGN.top),
    bottom: pick(COVER_BOTTOMS, row.cover_bottom, DEFAULT_COVER_DESIGN.bottom)
  }
}

export function getBook(db: DatabaseSync): Book | null {
  const row = db
    .prepare(
      `SELECT title, genre, languages, cover_color, cover_art, cover_frame, cover_top, cover_bottom,
              shelf, featured, created_at, updated_at
       FROM book WHERE id = 1`
    )
    .get() as BookRow | undefined

  if (!row) return null

  return {
    title: row.title,
    genre: row.genre,
    languages: JSON.parse(row.languages) as Language[],
    coverColor: row.cover_color as CoverColor,
    cover: coverFromRow(row),
    synopsis: getSynopsis(db),
    shelf: row.featured === 1 && row.shelf === 'writing' ? 'featured' : (row.shelf as Shelf),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}
