import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { BookInfo } from '../shared/book'
import type { PdfFonts } from './services/pdf-export'

// Só para os testes: as fontes do PDF direto da pasta do projeto (no app, elas
// vêm de pdf-fonts.ts, que o electron-vite copia junto com o programa).
const FONTS_DIR = join(process.cwd(), 'src', 'main', 'fonts')
export const TEST_PDF_FONTS: PdfFonts = {
  regular: join(FONTS_DIR, 'Literata-Regular.ttf'),
  italic: join(FONTS_DIR, 'Literata-Italic.ttf'),
  bold: join(FONTS_DIR, 'Literata-Bold.ttf'),
  boldItalic: join(FONTS_DIR, 'Literata-BoldItalic.ttf')
}

// Só para os testes: apaga a pasta temporária usada por um teste.
//
// No Windows, o antivírus pode segurar por alguns instantes um arquivo
// recém-criado (ex.: o SQLite que o teste acabou de fechar), e a remoção falha
// com "Permission denied" (EPERM/EBUSY). Com maxRetries, o Node tenta de novo,
// esperando um pouco mais a cada vez (100, 200, 300... ms; até 1,5 s no total).
//
// Tem que ser o rm assíncrono: no Node 24, o rmSync no Windows ignora as novas
// tentativas nesse erro e falha na hora.
export function removeTempDir(dir: string): Promise<void> {
  return rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
}

/**
 * Só para os testes de livros antigos: grava o livro só com as colunas que a tabela "book"
 * tem desde a versão 1. (O insertBook usa também as colunas novas, como as dos enfeites
 * da capa, que um livro antigo ainda não tem.)
 */
export function insertOldBook(db: DatabaseSync, info: BookInfo, now: Date): void {
  db.prepare(
    `INSERT INTO book (id, title, genre, languages, cover_color, created_at, updated_at)
     VALUES (1, :title, :genre, :languages, :coverColor, :now, :now)`
  ).run({
    title: info.title,
    genre: info.genre,
    languages: JSON.stringify(info.languages),
    coverColor: info.coverColor,
    now: now.toISOString()
  })
}
