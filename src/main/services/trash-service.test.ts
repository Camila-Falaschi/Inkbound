import { existsSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import { StorageError } from '../storage/errors'
import { removeTempDir } from '../test-helpers'
import { createBook, getBookOverview, listBooks } from './library-service'
import { moveBookToTrash, restoreBookFromTrash, TRASH_DIR_NAME } from './trash-service'

const info: BookInfo = {
  title: 'O Último Dragão',
  author: 'Camila',
  genre: 'Fantasia',
  languages: ['pt-BR'],
  coverColor: 'green'
}

let libraryDir: string

beforeEach(() => {
  libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
  createBook(libraryDir, info)
})

afterEach(async () => {
  await removeTempDir(join(libraryDir, '..'))
})

const shelf = () => listBooks(libraryDir).map((entry) => entry.folderName)

describe('moveBookToTrash', () => {
  it('tira o livro da estante e guarda a pasta inteira na lixeira', async () => {
    const trashId = await moveBookToTrash(libraryDir, 'O Último Dragão', new Date('2026-10-03T16:45:12.123Z'))

    expect(trashId).toBe('2026-10-03T16-45-12-123Z O Último Dragão')
    expect(shelf()).toEqual([])
    expect(readdirSync(join(libraryDir, TRASH_DIR_NAME))).toEqual([trashId])
    expect(existsSync(join(libraryDir, TRASH_DIR_NAME, trashId, 'livro.inkbound'))).toBe(true)
  })

  it('recusa nomes que tentam sair da biblioteca', async () => {
    await expect(moveBookToTrash(libraryDir, '..\\..\\Windows')).rejects.toBeInstanceOf(StorageError)
    await expect(moveBookToTrash(libraryDir, '..')).rejects.toBeInstanceOf(StorageError)
    expect(shelf()).toEqual(['O Último Dragão'])
  })

  it('livro que não existe: erro, e nada muda', async () => {
    await expect(moveBookToTrash(libraryDir, 'Não existe')).rejects.toBeInstanceOf(StorageError)
    expect(shelf()).toEqual(['O Último Dragão'])
  })
})

describe('restoreBookFromTrash', () => {
  it('desfazer traz o livro de volta, com tudo dentro', async () => {
    const trashId = await moveBookToTrash(libraryDir, 'O Último Dragão')
    const folderName = await restoreBookFromTrash(libraryDir, trashId)

    expect(folderName).toBe('O Último Dragão')
    expect(shelf()).toEqual(['O Último Dragão'])
    expect(getBookOverview(libraryDir, folderName).book.author).toBe('Camila')
    expect(readdirSync(join(libraryDir, TRASH_DIR_NAME))).toEqual([])
  })

  it('se o nome foi ocupado enquanto estava na lixeira, volta como "(2)"', async () => {
    const trashId = await moveBookToTrash(libraryDir, 'O Último Dragão')
    createBook(libraryDir, info) // um livro novo com o mesmo título

    const folderName = await restoreBookFromTrash(libraryDir, trashId)
    expect(folderName).toBe('O Último Dragão (2)')
    expect(shelf().sort()).toEqual(['O Último Dragão', 'O Último Dragão (2)'])
  })

  it('recusa nomes que tentam sair da lixeira', async () => {
    await expect(restoreBookFromTrash(libraryDir, '..\\O Último Dragão')).rejects.toBeInstanceOf(StorageError)
    await expect(restoreBookFromTrash(libraryDir, 'não está na lixeira')).rejects.toBeInstanceOf(StorageError)
  })
})
