import type { DatabaseSync } from 'node:sqlite'
import { docWordCount, isRichTextDoc, type RichTextDoc } from '../../shared/rich-text'
import { getBrainstormRow, saveBrainstormRow } from '../repositories/brainstorm-repo'
import { touchBook } from '../repositories/book-repo'
import { transaction } from '../storage/database'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'

// O Brainstorm de um livro: uma página só, contínua, sem idioma (ver a migração 004).
// Ler e gravar seguem as mesmas regras do texto das cenas.

/** O texto do Brainstorm (null = ainda vazio) e as palavras. */
export function getBrainstorm(db: DatabaseSync): { doc: RichTextDoc | null; wordCount: number } {
  const row = getBrainstormRow(db)
  if (!row || row.body === null) return { doc: null, wordCount: 0 }

  // Como nas cenas: um texto que não dá para ler NUNCA vira página em branco (salvar
  // por cima apagaria o que estava lá). A tela mostra o erro em vez do editor.
  let doc: unknown
  try {
    doc = JSON.parse(row.body)
  } catch {
    doc = null
  }
  if (!isRichTextDoc(doc)) throw new StructureError('O Brainstorm deste livro está danificado e não pôde ser lido.')
  return { doc, wordCount: row.word_count }
}

/** Grava o texto do Brainstorm. As palavras são contadas aqui; o livro fica "editado agora". */
export function saveBrainstorm(db: DatabaseSync, doc: RichTextDoc, now = new Date()): number {
  return transaction(db, () => {
    const wordCount = docWordCount(doc)
    saveBrainstormRow(db, JSON.stringify(doc), wordCount, now)
    touchBook(db, now)
    return wordCount
  })
}

// --- Pedidos da tela (pelo IPC): abrem o livro pela pasta, conferem e fecham ----------

export function getBookBrainstorm(
  libraryDir: string,
  folderName: unknown
): { doc: RichTextDoc | null; wordCount: number } {
  return withBook(libraryDir, folderName, (db) => getBrainstorm(db))
}

/** Grava o Brainstorm de um livro. Devolve as palavras. */
export function saveBookBrainstorm(libraryDir: string, folderName: unknown, doc: unknown): number {
  if (!isRichTextDoc(doc)) throw new StructureError('Pedido inválido: o texto não está no formato do editor.')
  return withBook(libraryDir, folderName, (db) => saveBrainstorm(db, doc))
}
