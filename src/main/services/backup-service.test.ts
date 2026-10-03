import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import { BOOK_FILE_NAME } from '../storage/book-file'
import { StorageError } from '../storage/errors'
import { checkBackupDir, createBackup } from './backup-service'
import { createBook, getBookOverview } from './library-service'
import { moveBookToTrash } from './trash-service'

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

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

function titleIn(path: string): string {
  const db = new DatabaseSync(path, { readOnly: true })
  const row = db.prepare('SELECT title FROM book').get() as { title: string }
  db.close()
  return row.title
}

describe('createBackup', () => {
  it('copia a biblioteca inteira para uma pasta com data, com os livros conferidos', () => {
    createBook(libraryDir, info)
    createBook(libraryDir, { ...info, title: 'Moonfall' })
    getBookOverview(libraryDir, 'Moonfall', { safetyCopy: true }) // gera uma cópia em .seguranca

    const report = createBackup(libraryDir, backupDir, now)

    expect(report.folderName).toBe('Inkbound 2026-10-03 16h45')
    expect(report.books).toBe(2)
    expect(report.copiedAsIs).toEqual([])
    expect(report.bytes).toBeGreaterThan(0)
    expect(readdirSync(backupDir)).toEqual(['Inkbound 2026-10-03 16h45']) // nada "(incompleto)"

    const backup = join(backupDir, report.folderName)
    expect(readdirSync(backup).sort()).toEqual(['LEIA-ME.txt', 'Livros', 'backup.json'])
    expect(titleIn(join(backup, 'Livros', 'O Último Dragão', BOOK_FILE_NAME))).toBe('O Último Dragão')
    expect(titleIn(join(backup, 'Livros', 'Moonfall', BOOK_FILE_NAME))).toBe('Moonfall')
    expect(readdirSync(join(backup, 'Livros', 'Moonfall', '.seguranca'))).toHaveLength(1)
  })

  it('não mexe na biblioteca original', () => {
    createBook(libraryDir, info)
    createBackup(libraryDir, backupDir, now)
    expect(readdirSync(join(libraryDir, 'O Último Dragão'))).toEqual([BOOK_FILE_NAME])
  })

  it('deixa a lixeira de fora', async () => {
    createBook(libraryDir, info)
    createBook(libraryDir, { ...info, title: 'Excluído' })
    await moveBookToTrash(libraryDir, 'Excluído')

    const report = createBackup(libraryDir, backupDir, now)
    expect(report.books).toBe(1)
    expect(readdirSync(join(backupDir, report.folderName, 'Livros'))).toEqual(['O Último Dragão'])
  })

  it('livro danificado é copiado como está (nada fica para trás) e aparece no relatório', () => {
    createBook(libraryDir, info)
    mkdirSync(join(libraryDir, 'Estragado'))
    writeFileSync(join(libraryDir, 'Estragado', BOOK_FILE_NAME), 'não é um banco de dados '.repeat(10))

    const report = createBackup(libraryDir, backupDir, now)

    expect(report.books).toBe(2)
    expect(report.copiedAsIs).toEqual(['Estragado'])
    const copied = readFileSync(join(backupDir, report.folderName, 'Livros', 'Estragado', BOOK_FILE_NAME), 'utf8')
    expect(copied).toContain('não é um banco de dados')
  })

  it('dois backups no mesmo minuto ganham pastas diferentes', () => {
    createBook(libraryDir, info)
    createBackup(libraryDir, backupDir, now)
    const second = createBackup(libraryDir, backupDir, now)
    expect(second.folderName).toBe('Inkbound 2026-10-03 16h45 (2)')
  })

  it('pasta de backup inacessível (HD desconectado): erro claro, nada criado', () => {
    createBook(libraryDir, info)
    const missing = join(root, 'HD que não está conectado')
    try {
      createBackup(libraryDir, missing, now)
      expect.unreachable('deveria ter falhado')
    } catch (error) {
      expect(error).toBeInstanceOf(StorageError)
      expect((error as StorageError).code).toBe('unavailable')
    }
    expect(existsSync(missing)).toBe(false)
  })

  it('biblioteca ainda vazia também gera um backup válido', () => {
    const report = createBackup(libraryDir, backupDir, now)
    expect(report.books).toBe(0)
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
