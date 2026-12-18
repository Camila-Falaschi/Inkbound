import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { extractText } from 'unpdf'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo, CreateBookResult } from '../../shared/book'
import { BOOK_FILE_NAME } from '../storage/book-file'
import { StorageError } from '../storage/errors'
import { removeTempDir, TEST_PDF_FONTS } from '../test-helpers'
import { addSeed } from './library-data-service'
import { createBook, withBook } from './library-service'
import { addChapter, saveSceneText } from './manuscript-service'
import { checkReadableCopyDir, saveReadableCopy } from './readable-copy-service'

const info: BookInfo = {
  title: 'O Último Dragão',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}

// Hora do computador, para o nome da pasta não depender do fuso.
const now = new Date(2026, 11, 8, 14, 30, 0)

let root: string
let libraryDir: string
let targetDir: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  libraryDir = join(root, 'Livros')
  targetDir = join(root, 'Documentos')
  mkdirSync(targetDir)
})

afterEach(async () => {
  await removeTempDir(root)
})

function created(result: CreateBookResult): string {
  if (result.status !== 'created') throw new Error('o livro de teste não foi criado')
  return result.folderName
}

/** Um livro com uma frase no capítulo 1, em português. */
function bookWith(title: string, sentence: string): string {
  const folderName = created(createBook(libraryDir, { ...info, title }))
  withBook(libraryDir, folderName, (db) => {
    const { sceneId } = addChapter(db, null)
    saveSceneText(db, sceneId, 'pt-BR', {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: sentence }] }]
    })
  })
  return folderName
}

/** O .txt da cópia, sem o BOM e com "\n" no lugar do CRLF. */
function readText(path: string): string {
  return readFileSync(path, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n')
}

describe('saveReadableCopy: um livro (Visão geral)', () => {
  it('cria "<livro> <data>" com o PDF e o .txt de cada idioma, direto na pasta', async () => {
    const folderName = bookWith('O Último Dragão', 'O quarto estava em silêncio.')

    const report = await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, folderName, now)

    expect(report).toEqual({
      folderName: 'O Último Dragão 2026-12-08 14h30',
      path: join(targetDir, 'O Último Dragão 2026-12-08 14h30'),
      books: 1,
      failed: []
    })
    expect(readdirSync(targetDir)).toEqual(['O Último Dragão 2026-12-08 14h30']) // nada "(incompleto)"
    expect(readdirSync(report.path).sort()).toEqual([
      'O Último Dragão (EN).pdf',
      'O Último Dragão (EN).txt',
      'O Último Dragão (PT).pdf',
      'O Último Dragão (PT).txt'
    ])
    expect(readText(join(report.path, 'O Último Dragão (PT).txt'))).toContain('\nO quarto estava em silêncio.\n')
    const { text } = await extractText(new Uint8Array(readFileSync(join(report.path, 'O Último Dragão (PT).pdf'))), {
      mergePages: true
    })
    expect(text.replace(/\s+/g, ' ')).toContain('O quarto estava em silêncio.')
  })

  it('o nome do autor das Configurações vai no .txt e no PDF; sem nome, nenhum', async () => {
    const folderName = bookWith('O Último Dragão', 'Texto.')

    const named = await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, folderName, now, 'Camila')
    expect(readText(join(named.path, 'O Último Dragão (PT).txt')).split('\n').slice(0, 3)).toEqual([
      'O Último Dragão',
      '',
      'Camila'
    ])
    const { text } = await extractText(new Uint8Array(readFileSync(join(named.path, 'O Último Dragão (PT).pdf'))), {
      mergePages: true
    })
    expect(text).toContain('Camila')

    const unnamed = await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, folderName, new Date(2026, 11, 8, 15, 0))
    expect(readText(join(unnamed.path, 'O Último Dragão (PT).txt'))).not.toContain('Camila')
  })

  it('a linha que separa ideias (os cinco hífens) sai no PDF e vira "---" no .txt', async () => {
    const folderName = created(createBook(libraryDir, info))
    withBook(libraryDir, folderName, (db) => {
      const { sceneId } = addChapter(db, null)
      saveSceneText(db, sceneId, 'pt-BR', {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Antes da linha.' }] },
          { type: 'horizontalRule' },
          { type: 'paragraph', content: [{ type: 'text', text: 'Depois da linha.' }] }
        ]
      })
    })

    const report = await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, folderName, now)
    expect(readText(join(report.path, 'O Último Dragão (PT).txt'))).toContain('Antes da linha.\n\n---\n\nDepois da linha.')
    const { text } = await extractText(new Uint8Array(readFileSync(join(report.path, 'O Último Dragão (PT).pdf'))), {
      mergePages: true
    })
    expect(text.replace(/\s+/g, ' ')).toContain('Antes da linha.')
    expect(text.replace(/\s+/g, ' ')).toContain('Depois da linha.')
  })

  it('só aquele livro: os outros e o Stories Board ficam de fora', async () => {
    const folderName = bookWith('O Último Dragão', 'Texto.')
    bookWith('Moonfall', 'Outro texto.')
    addSeed(libraryDir, { title: '', premise: 'Uma ideia.', size: 'short', fragmentIds: [] })

    const report = await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, folderName, now)

    expect(readdirSync(report.path).filter((name) => !name.startsWith('O Último Dragão'))).toEqual([])
  })

  it('livro que não existe: erro claro, nada criado', async () => {
    const error = await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, 'Não existe', now).then(
      () => expect.unreachable('deveria ter falhado'),
      (caught: unknown) => caught
    )
    expect(error).toBeInstanceOf(StorageError)
    expect((error as StorageError).code).toBe('not-found')
    expect(readdirSync(targetDir)).toEqual([])
  })

  it('livro danificado: erro, e nenhuma pasta pela metade', async () => {
    mkdirSync(join(libraryDir, 'Estragado'), { recursive: true })
    writeFileSync(join(libraryDir, 'Estragado', BOOK_FILE_NAME), 'não é um banco de dados '.repeat(10))

    await expect(saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, 'Estragado', now)).rejects.toThrow()
    expect(readdirSync(targetDir)).toEqual([])
  })
})

describe('saveReadableCopy: todos os livros (cartão do backup)', () => {
  it('cria "Inkbound para ler <data>" com uma pasta por livro e o Stories Board e Commonplace', async () => {
    bookWith('O Último Dragão', 'O quarto estava em silêncio.')
    bookWith('Moonfall', 'The moon fell.')
    addSeed(libraryDir, { title: '', premise: 'Um faroleiro recebe cartas.', size: 'short', fragmentIds: [] })

    const report = await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, null, now)

    expect(report.folderName).toBe('Inkbound para ler 2026-12-08 14h30')
    expect(report.books).toBe(2)
    expect(report.failed).toEqual([])
    // Igual à pasta "Para ler" do backup: sem os dados para restaurar e sem o LEIA PRIMEIRO.
    expect(readdirSync(report.path).sort()).toEqual(['Moonfall', 'O Último Dragão', 'Stories Board e Commonplace.txt'])
    expect(readdirSync(join(report.path, 'O Último Dragão')).sort()).toEqual([
      'O Último Dragão (EN).pdf',
      'O Último Dragão (EN).txt',
      'O Último Dragão (PT).pdf',
      'O Último Dragão (PT).txt'
    ])
    expect(readText(join(report.path, 'Moonfall', 'Moonfall (PT).txt'))).toContain('\nThe moon fell.\n')
    expect(readText(join(report.path, 'Stories Board e Commonplace.txt'))).toContain('\nUm faroleiro recebe cartas.\n')
  })

  it('livro danificado fica de fora e aparece no relatório; os outros vão', async () => {
    bookWith('O Último Dragão', 'Texto.')
    mkdirSync(join(libraryDir, 'Estragado'))
    writeFileSync(join(libraryDir, 'Estragado', BOOK_FILE_NAME), 'não é um banco de dados '.repeat(10))

    const report = await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, null, now)

    expect(report.books).toBe(1)
    expect(report.failed).toEqual(['Estragado'])
    expect(readdirSync(report.path)).toEqual(['O Último Dragão']) // sem pasta pela metade
  })

  it('biblioteca sem livros nem quadro: a pasta sai vazia, sem erro', async () => {
    const report = await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, null, now)
    expect(report.books).toBe(0)
    expect(readdirSync(report.path)).toEqual([])
  })

  it('duas cópias no mesmo minuto ganham pastas diferentes', async () => {
    bookWith('O Último Dragão', 'Texto.')
    await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, null, now)
    const second = await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, null, now)
    expect(second.folderName).toBe('Inkbound para ler 2026-12-08 14h30 (2)')
  })

  it('não mexe na biblioteca', async () => {
    bookWith('O Último Dragão', 'Texto.')
    await saveReadableCopy(libraryDir, targetDir, TEST_PDF_FONTS, null, now)
    expect(readdirSync(libraryDir)).toEqual(['O Último Dragão'])
  })
})

describe('a pasta escolhida', () => {
  it('dentro da pasta dos livros: recusada, nada criado', async () => {
    bookWith('O Último Dragão', 'Texto.')
    const inside = join(libraryDir, 'Cópias')
    mkdirSync(inside)

    expect(checkReadableCopyDir(inside, libraryDir).status).toBe('invalid')
    expect(checkReadableCopyDir(libraryDir.toUpperCase(), libraryDir).status).toBe('invalid')
    expect(checkReadableCopyDir(targetDir, libraryDir, {})).toEqual({ status: 'ok' })
    await expect(saveReadableCopy(libraryDir, inside, TEST_PDF_FONTS, null, now)).rejects.toThrow(/pasta dos livros/)
    expect(readdirSync(inside)).toEqual([])
  })

  it('sincronizada com o OneDrive: recusada (a cópia iria para a nuvem)', () => {
    const env = { OneDrive: join(root, 'OneDrive') }
    expect(checkReadableCopyDir(join(root, 'OneDrive', 'Documentos'), libraryDir, env)).toMatchObject({
      status: 'invalid',
      message: expect.stringMatching(/OneDrive/)
    })
    expect(checkReadableCopyDir(join(root, 'OneDriveAntigo'), libraryDir, env)).toEqual({ status: 'ok' })
  })

  it('inacessível (HD desconectado): erro claro', async () => {
    const missing = join(root, 'HD que não está conectado')
    const error = await saveReadableCopy(libraryDir, missing, TEST_PDF_FONTS, null, now).then(
      () => expect.unreachable('deveria ter falhado'),
      (caught: unknown) => caught
    )
    expect(error).toBeInstanceOf(StorageError)
    expect((error as StorageError).code).toBe('unavailable')
    expect(existsSync(missing)).toBe(false)
  })
})
