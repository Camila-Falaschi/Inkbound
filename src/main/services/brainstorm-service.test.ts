import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo, CreateBookResult } from '../../shared/book'
import type { RichTextDoc } from '../../shared/rich-text'
import { getBook, insertBook } from '../repositories/book-repo'
import { BOOK_FILE_NAME } from '../storage/book-file'
import { openDatabase } from '../storage/database'
import { migrate } from '../storage/migrate'
import { MIGRATIONS } from '../storage/migrations'
import { removeTempDir } from '../test-helpers'
import { getBookBrainstorm, saveBookBrainstorm } from './brainstorm-service'
import { createBook, withBook } from './library-service'
import { StructureError } from './manuscript-service'
import { exportBrainstormMarkdown } from './markdown-export'

const info: BookInfo = {
  title: 'O Último Dragão',
  author: 'Camila',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}

let libraryDir: string
let folderName: string

beforeEach(() => {
  libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
  folderName = created(createBook(libraryDir, info))
})

afterEach(async () => {
  await removeTempDir(join(libraryDir, '..'))
})

function created(result: CreateBookResult): string {
  if (result.status !== 'created') throw new Error(`livro não foi criado: ${result.status}`)
  return result.folderName
}

// Um texto do editor com um parágrafo por linha.
function doc(...paragraphs: string[]): RichTextDoc {
  return {
    type: 'doc',
    content: paragraphs.map((text) => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }))
  }
}

describe('Brainstorm do livro', () => {
  it('todo livro novo já nasce com o Brainstorm, vazio', () => {
    expect(getBookBrainstorm(libraryDir, folderName)).toEqual({ doc: null, wordCount: 0 })
  })

  it('salva e lê de volta, contando as palavras; o livro fica "editado agora"', () => {
    const before = withBook(libraryDir, folderName, (db) => getBook(db)!.updatedAt)
    const text = doc('Ela era maga, no começo.', 'Depois virou só uma pessoa comum.')
    expect(saveBookBrainstorm(libraryDir, folderName, text)).toBe(11)
    expect(getBookBrainstorm(libraryDir, folderName)).toEqual({ doc: text, wordCount: 11 })
    const after = withBook(libraryDir, folderName, (db) => getBook(db)!.updatedAt)
    expect(after >= before).toBe(true)
  })

  it('recusa um texto fora do formato do editor', () => {
    expect(() => saveBookBrainstorm(libraryDir, folderName, { type: 'texto' })).toThrow(StructureError)
    expect(() => saveBookBrainstorm(libraryDir, folderName, null)).toThrow('não está no formato do editor')
  })

  it('texto danificado no arquivo vira erro, nunca página em branco', () => {
    withBook(libraryDir, folderName, (db) => db.exec(`UPDATE brainstorm SET body = 'não é JSON' WHERE id = 1`))
    expect(() => getBookBrainstorm(libraryDir, folderName)).toThrow('Brainstorm deste livro está danificado')
  })

  it('um livro de antes do Brainstorm (versão 3) ganha o seu, vazio, ao abrir', () => {
    const folder = join(libraryDir, 'Livro Antigo')
    mkdirSync(folder)
    const old = openDatabase(join(folder, BOOK_FILE_NAME))
    migrate(old, MIGRATIONS.slice(0, 3))
    insertBook(old, { ...info, title: 'Livro Antigo' }, new Date())
    old.close()

    expect(getBookBrainstorm(libraryDir, 'Livro Antigo')).toEqual({ doc: null, wordCount: 0 })
    saveBookBrainstorm(libraryDir, 'Livro Antigo', doc('Agora tem.'))
    expect(getBookBrainstorm(libraryDir, 'Livro Antigo').wordCount).toBe(2)
  })
})

describe('Brainstorm em Markdown (para o backup)', () => {
  it('vazio não vira arquivo; com texto, título e parágrafos (os vazios ficam de fora)', () => {
    withBook(libraryDir, folderName, (db, book) => {
      expect(exportBrainstormMarkdown(db, book)).toBeNull()
    })
    saveBookBrainstorm(libraryDir, folderName, doc('', '   '))
    withBook(libraryDir, folderName, (db, book) => {
      expect(exportBrainstormMarkdown(db, book)).toBeNull()
    })
    saveBookBrainstorm(libraryDir, folderName, doc('Ela era maga.', '', 'Um dragão velho.'))
    withBook(libraryDir, folderName, (db, book) => {
      expect(exportBrainstormMarkdown(db, book)).toBe(
        '# O Último Dragão — Brainstorm\n\nEla era maga.\n\nUm dragão velho.\n'
      )
    })
  })

  it('texto danificado: o arquivo sai com o aviso', () => {
    withBook(libraryDir, folderName, (db) => db.exec(`UPDATE brainstorm SET body = '{' WHERE id = 1`))
    withBook(libraryDir, folderName, (db, book) => {
      expect(exportBrainstormMarkdown(db, book)).toContain('Este texto não pôde ser lido')
    })
  })
})
