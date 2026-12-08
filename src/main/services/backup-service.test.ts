import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo, CreateBookResult } from '../../shared/book'
import { BOOK_FILE_NAME } from '../storage/book-file'
import { libraryFilePath, LIBRARY_DIR_NAME, LIBRARY_FILE_NAME } from '../storage/library-file'
import { StorageError } from '../storage/errors'
import { removeTempDir, TEST_PDF_FONTS } from '../test-helpers'
import { checkBackupDir, createBackup, DATA_DIR_NAME, README_FILE_NAME } from './backup-service'
import {
  addSeed,
  getLibraryData,
  openSeedStory,
  saveSeedStoryDetails,
  saveSeedStoryText
} from './library-data-service'
import { saveBookBrainstorm } from './brainstorm-service'
import { createBook, getBookOverview, withBook } from './library-service'
import { addChapter, saveSceneText } from './manuscript-service'
import { moveBookToTrash } from './trash-service'

function created(result: CreateBookResult): { folderName: string } {
  if (result.status !== 'created') throw new Error('o livro de teste não foi criado')
  return result
}

const info: BookInfo = {
  title: 'O Último Dragão',
  author: 'Camila',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}

// Hora do computador, para o nome da pasta não depender do fuso.
const now = new Date(2026, 9, 3, 16, 45, 12)

let root: string
let libraryDir: string
let backupDir: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  libraryDir = join(root, 'Livros')
  backupDir = join(root, 'HD externo', 'Backups Inkbound')
  mkdirSync(backupDir, { recursive: true })
})

afterEach(async () => {
  await removeTempDir(root)
})

function titleIn(path: string): string {
  const db = new DatabaseSync(path, { readOnly: true })
  const row = db.prepare('SELECT title FROM book').get() as { title: string }
  db.close()
  return row.title
}

describe('createBackup', () => {
  it('copia a biblioteca inteira para uma pasta com data, com os livros conferidos', async () => {
    createBook(libraryDir, info)
    createBook(libraryDir, { ...info, title: 'Moonfall' })
    getBookOverview(libraryDir, 'Moonfall', { safetyCopy: true }) // gera uma cópia em .seguranca

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)

    expect(report.folderName).toBe('Inkbound 2026-10-03 16h45')
    expect(report.books).toBe(2)
    expect(report.copiedAsIs).toEqual([])
    expect(report.bytes).toBeGreaterThan(0)
    expect(readdirSync(backupDir)).toEqual(['Inkbound 2026-10-03 16h45']) // nada "(incompleto)"

    const backup = join(backupDir, report.folderName)
    expect(readdirSync(backup).sort()).toEqual([DATA_DIR_NAME, README_FILE_NAME, 'Markdown', 'Para ler', 'backup.json'])
    expect(titleIn(join(backup, DATA_DIR_NAME, 'O Último Dragão', BOOK_FILE_NAME))).toBe('O Último Dragão')
    expect(titleIn(join(backup, DATA_DIR_NAME, 'Moonfall', BOOK_FILE_NAME))).toBe('Moonfall')
    expect(readdirSync(join(backup, DATA_DIR_NAME, 'Moonfall', '.seguranca'))).toHaveLength(1)
  })

  it('cópia em Markdown: um arquivo por livro e por idioma, com o texto', async () => {
    const { folderName } = created(createBook(libraryDir, info))
    withBook(libraryDir, folderName, (db) => {
      const { sceneId } = addChapter(db, null)
      saveSceneText(db, sceneId, 'pt-BR', {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'O quarto estava em silêncio.' }] }]
      })
    })

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)

    expect(report.markdownFailed).toEqual([])
    const markdownDir = join(backupDir, report.folderName, 'Markdown')
    expect(readdirSync(markdownDir).sort()).toEqual(['O Último Dragão (English).md', 'O Último Dragão (Português).md'])
    expect(readFileSync(join(markdownDir, 'O Último Dragão (Português).md'), 'utf8')).toBe(
      '# O Último Dragão\n\n*Camila*\n\n## Capítulo 1\n\nO quarto estava em silêncio.\n'
    )
    expect(readFileSync(join(markdownDir, 'O Último Dragão (English).md'), 'utf8')).toBe(
      '# O Último Dragão\n\n*Camila*\n\n## Chapter 1\n'
    )
    expect(readFileSync(join(backupDir, report.folderName, README_FILE_NAME), 'utf8')).toContain('Markdown')
    const manifest = JSON.parse(readFileSync(join(backupDir, report.folderName, 'backup.json'), 'utf8'))
    expect(manifest.books[0].markdown).toEqual(['O Último Dragão (Português).md', 'O Último Dragão (English).md'])
  })

  it('cópia em Markdown: o Brainstorm vira um arquivo à parte (só quando tem texto)', async () => {
    const { folderName } = created(createBook(libraryDir, info))
    saveBookBrainstorm(libraryDir, folderName, {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'No começo, ela era maga.' }] }]
    })

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)

    const markdownDir = join(backupDir, report.folderName, 'Markdown')
    expect(readdirSync(markdownDir).sort()).toEqual([
      'O Último Dragão (Brainstorm).md',
      'O Último Dragão (English).md',
      'O Último Dragão (Português).md'
    ])
    expect(readFileSync(join(markdownDir, 'O Último Dragão (Brainstorm).md'), 'utf8')).toBe(
      '# O Último Dragão — Brainstorm\n\nNo começo, ela era maga.\n'
    )
  })

  it('cópia em Markdown: cada conto com texto vira um arquivo em Contos (nomes repetidos ganham "(2)")', async () => {
    const story = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
    const seedIdea = (premise: string, title = '', pull = 2) => ({ title, premise, size: 'short', pull, moods: [], fragmentIds: [] })

    // Pull 3: vem primeiro no quadro (e no backup), então fica com o nome sem "(2)".
    const titled = addSeed(libraryDir, seedIdea('Um faroleiro recebe cartas endereçadas ao mar.', '', 3))
    openSeedStory(libraryDir, titled.id)
    saveSeedStoryText(libraryDir, titled.id, story('A primeira carta chegou numa terça.'))
    saveSeedStoryDetails(libraryDir, titled.id, { title: 'O Faroleiro', language: 'pt-BR' })

    // Outro conto com o mesmo nome (o da seed), e um conto ainda vazio, que fica de fora.
    const sameName = addSeed(libraryDir, seedIdea('Outra ideia.', 'o faroleiro'))
    openSeedStory(libraryDir, sameName.id)
    saveSeedStoryText(libraryDir, sameName.id, story('Outro começo.'))
    openSeedStory(libraryDir, addSeed(libraryDir, seedIdea('Uma ideia sem texto ainda.')).id)

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)

    const storiesDir = join(backupDir, report.folderName, 'Markdown', 'Contos')
    expect(readdirSync(storiesDir).sort()).toEqual(['O Faroleiro.md', 'o faroleiro (2).md'])
    expect(readFileSync(join(storiesDir, 'O Faroleiro.md'), 'utf8')).toBe(
      '# O Faroleiro\n\n*Ideia: Um faroleiro recebe cartas endereçadas ao mar.*\n\nA primeira carta chegou numa terça.\n'
    )
    expect(report.markdownFailed).toEqual([])
    expect(readFileSync(join(backupDir, report.folderName, README_FILE_NAME), 'utf8')).toContain('Contos')
  })

  it('sem contos com texto, não há pasta Contos', async () => {
    getLibraryData(libraryDir)
    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)
    expect(existsSync(join(backupDir, report.folderName, 'Markdown', 'Contos'))).toBe(false)
  })

  it('não mexe na biblioteca original', async () => {
    createBook(libraryDir, info)
    await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)
    expect(readdirSync(join(libraryDir, 'O Último Dragão'))).toEqual([BOOK_FILE_NAME])
  })

  it('deixa a lixeira de fora', async () => {
    createBook(libraryDir, info)
    createBook(libraryDir, { ...info, title: 'Excluído' })
    await moveBookToTrash(libraryDir, 'Excluído')

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)
    expect(report.books).toBe(1)
    expect(readdirSync(join(backupDir, report.folderName, DATA_DIR_NAME))).toEqual(['O Último Dragão'])
  })

  it('livro danificado é copiado como está (nada fica para trás) e aparece no relatório', async () => {
    createBook(libraryDir, info)
    mkdirSync(join(libraryDir, 'Estragado'))
    writeFileSync(join(libraryDir, 'Estragado', BOOK_FILE_NAME), 'não é um banco de dados '.repeat(10))

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)

    expect(report.books).toBe(2)
    expect(report.copiedAsIs).toEqual(['Estragado'])
    const copied = readFileSync(join(backupDir, report.folderName, DATA_DIR_NAME, 'Estragado', BOOK_FILE_NAME), 'utf8')
    expect(copied).toContain('não é um banco de dados')
    // Sem Markdown e sem cópia legível para o livro danificado (não dá para ler o texto),
    // sem derrubar o backup.
    expect(readdirSync(join(backupDir, report.folderName, 'Markdown')).filter((name) => name.startsWith('Estragado'))).toEqual([])
    expect(readdirSync(join(backupDir, report.folderName, 'Para ler'))).toEqual(['O Último Dragão'])
    expect(report.markdownFailed).toEqual([])
    expect(report.readableFailed).toEqual([])
  })

  it('dois backups no mesmo minuto ganham pastas diferentes', async () => {
    createBook(libraryDir, info)
    await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)
    const second = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)
    expect(second.folderName).toBe('Inkbound 2026-10-03 16h45 (2)')
  })

  it('pasta de backup inacessível (HD desconectado): erro claro, nada criado', async () => {
    createBook(libraryDir, info)
    const missing = join(root, 'HD que não está conectado')
    const error = await createBackup(libraryDir, missing, TEST_PDF_FONTS, now).then(
      () => expect.unreachable('deveria ter falhado'),
      (caught: unknown) => caught
    )
    expect(error).toBeInstanceOf(StorageError)
    expect((error as StorageError).code).toBe('unavailable')
    expect(existsSync(missing)).toBe(false)
  })

  it('biblioteca ainda vazia também gera um backup válido', async () => {
    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)
    expect(report.books).toBe(0)
  })

  it('copia também o banco da biblioteca (Stories Board e Commonplace), conferido', async () => {
    createBook(libraryDir, info)
    getLibraryData(libraryDir) // cria o banco da biblioteca
    getLibraryData(libraryDir, { safetyCopy: true }) // e uma cópia de segurança dele

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)

    const copied = join(backupDir, report.folderName, DATA_DIR_NAME, LIBRARY_DIR_NAME)
    expect(readdirSync(copied).sort()).toEqual(['.seguranca', LIBRARY_FILE_NAME])
    const db = new DatabaseSync(join(copied, LIBRARY_FILE_NAME), { readOnly: true })
    expect(db.prepare('SELECT count(*) AS n FROM seed').get()).toEqual({ n: 0 })
    db.close()
    expect(report.books).toBe(1) // a .biblioteca não conta como livro
    expect(report.copiedAsIs).toEqual([])
    expect(readFileSync(join(backupDir, report.folderName, README_FILE_NAME), 'utf8')).toContain('.biblioteca')
  })

  it('banco da biblioteca danificado: copiado como está e avisado', async () => {
    getLibraryData(libraryDir)
    writeFileSync(libraryFilePath(libraryDir), 'não é um banco de dados '.repeat(10))

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now)

    expect(report.copiedAsIs).toEqual(['Stories Board e Commonplace'])
    const copied = readFileSync(join(backupDir, report.folderName, DATA_DIR_NAME, LIBRARY_DIR_NAME, LIBRARY_FILE_NAME), 'utf8')
    expect(copied).toContain('não é um banco de dados')
  })
})

describe('checkBackupDir', () => {
  const library = 'D:\\Inkbound\\Livros'

  it('pasta no HD externo: ok, em outro disco', () => {
    expect(checkBackupDir('E:\\Backups Inkbound', library, {})).toEqual({ status: 'ok', sameDiskAsLibrary: false })
  })

  it('pasta no mesmo disco dos livros: ok, mas avisa', () => {
    expect(checkBackupDir('D:\\Backups', library, {})).toEqual({ status: 'ok', sameDiskAsLibrary: true })
  })

  it('recusa pasta dentro da biblioteca (com qualquer combinação de maiúsculas)', () => {
    expect(checkBackupDir('d:\\inkbound\\livros\\backups', library, {}).status).toBe('invalid')
    expect(checkBackupDir(library, library, {}).status).toBe('invalid')
  })

  it('recusa pasta sincronizada com o OneDrive', () => {
    const env = { OneDrive: 'C:\\Users\\camil\\OneDrive' }
    const result = checkBackupDir('C:\\Users\\camil\\OneDrive\\Documentos\\Backups', library, env)
    expect(result).toMatchObject({ status: 'invalid', message: expect.stringMatching(/OneDrive/) })
  })

  it('não confunde uma pasta de nome parecido com a do OneDrive', () => {
    const env = { OneDrive: 'C:\\Users\\camil\\OneDrive' }
    expect(checkBackupDir('C:\\Users\\camil\\OneDriveAntigo', library, env).status).toBe('ok')
  })
})
