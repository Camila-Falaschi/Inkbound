import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import { StorageError } from '../storage/errors'
import { createBook, withBook } from './library-service'
import { getStructure, StructureError } from './manuscript-service'
import {
  addBookChapter,
  addBookPart,
  addBookScene,
  getBookStructure,
  moveBookItem,
  renameBookItem,
  restoreBookItem,
  trashBookItem
} from './structure-service'

const info: BookInfo = {
  title: 'O Último Dragão',
  author: 'Camila',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}

let libraryDir: string

beforeEach(() => {
  libraryDir = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
})

afterEach(() => {
  rmSync(libraryDir, { recursive: true, force: true })
})

function newBook(bookInfo: BookInfo = info): string {
  const result = createBook(libraryDir, bookInfo)
  if (result.status !== 'created') throw new Error('o livro de teste não foi criado')
  return result.folderName
}

// Títulos da árvore, um por linha, com recuo por nível (ex.: "  Capítulo · O Começo").
function titles(folderName: string): string[] {
  const names = { part: 'Parte', chapter: 'Capítulo', scene: 'Cena' }
  const lines: string[] = []
  const walk = (nodes: ReturnType<typeof getBookStructure>['nodes'], depth: number) => {
    for (const node of nodes) {
      lines.push(`${'  '.repeat(depth)}${names[node.kind]}${node.title ? ` · ${node.title}` : ''}`)
      walk(node.children, depth + 1)
    }
  }
  walk(getBookStructure(libraryDir, folderName).nodes, 0)
  return lines
}

describe('getBookStructure', () => {
  it('livro novo: árvore vazia, no primeiro idioma do livro', () => {
    const folderName = newBook()
    expect(getBookStructure(libraryDir, folderName)).toEqual({ language: 'pt-BR', nodes: [] })
  })

  it('livro só em inglês: a árvore vem em inglês', () => {
    const folderName = newBook({ ...info, languages: ['en-US'] })
    expect(getBookStructure(libraryDir, folderName).language).toBe('en-US')
  })

  it('recusa um nome de pasta que sai da biblioteca', () => {
    expect(() => getBookStructure(libraryDir, '..\\..\\Windows')).toThrow(StorageError)
    expect(() => getBookStructure(libraryDir, 42)).toThrow(StorageError)
  })
})

describe('criar', () => {
  it('capítulo devolve a primeira cena; cena nova devolve ela mesma; parte não tem cena', () => {
    const folderName = newBook()

    const part = addBookPart(libraryDir, folderName)
    expect(part.sceneId).toBeNull()

    const chapter = addBookChapter(libraryDir, folderName, part.itemId)
    const scene = addBookScene(libraryDir, folderName, chapter.itemId)
    expect(scene.sceneId).toBe(scene.itemId)

    const [partNode] = getBookStructure(libraryDir, folderName).nodes
    expect(partNode?.id).toBe(part.itemId)
    expect(partNode?.children[0]?.id).toBe(chapter.itemId)
    expect(partNode?.children[0]?.children.map((node) => node.id)).toEqual([chapter.sceneId, scene.itemId])
  })

  it('capítulo com partId null vai para o fim do livro', () => {
    const folderName = newBook()
    addBookPart(libraryDir, folderName)
    addBookChapter(libraryDir, folderName, null)
    expect(titles(folderName)).toEqual(['Parte', 'Capítulo', '  Cena'])
  })

  it('recusa identificadores que não são texto', () => {
    const folderName = newBook()
    expect(() => addBookChapter(libraryDir, folderName, 42)).toThrow(StructureError)
    expect(() => addBookChapter(libraryDir, folderName, undefined)).toThrow(StructureError)
    expect(() => addBookScene(libraryDir, folderName, '')).toThrow(StructureError)
    expect(titles(folderName)).toEqual([])
  })
})

describe('renomear', () => {
  it('grava o título no primeiro idioma do livro; o outro idioma fica como estava', () => {
    const folderName = newBook()
    const chapter = addBookChapter(libraryDir, folderName, null)
    renameBookItem(libraryDir, folderName, chapter.itemId, '  O Começo  ')

    expect(titles(folderName)).toEqual(['Capítulo · O Começo', '  Cena'])
    // Confere direto no arquivo: o título em inglês continua vazio.
    const english = withBook(libraryDir, folderName, (db) => getStructure(db, 'en-US'))
    expect(english[0]?.title).toBe('')
  })

  it('recusa título que não é texto', () => {
    const folderName = newBook()
    const chapter = addBookChapter(libraryDir, folderName, null)
    expect(() => renameBookItem(libraryDir, folderName, chapter.itemId, 42)).toThrow(StructureError)
  })
})

describe('mover', () => {
  it('sobe e desce entre os irmãos', () => {
    const folderName = newBook()
    const first = addBookChapter(libraryDir, folderName, null)
    const second = addBookChapter(libraryDir, folderName, null)
    renameBookItem(libraryDir, folderName, first.itemId, 'Primeiro')
    renameBookItem(libraryDir, folderName, second.itemId, 'Segundo')

    moveBookItem(libraryDir, folderName, second.itemId, 'up')
    expect(titles(folderName)).toEqual(['Capítulo · Segundo', '  Cena', 'Capítulo · Primeiro', '  Cena'])

    moveBookItem(libraryDir, folderName, second.itemId, 'down')
    expect(titles(folderName)).toEqual(['Capítulo · Primeiro', '  Cena', 'Capítulo · Segundo', '  Cena'])
  })

  it('recusa direção desconhecida', () => {
    const folderName = newBook()
    const chapter = addBookChapter(libraryDir, folderName, null)
    expect(() => moveBookItem(libraryDir, folderName, chapter.itemId, 'left')).toThrow(StructureError)
  })
})

describe('lixeira', () => {
  it('excluir e desfazer devolve o item com o que estava dentro', () => {
    const folderName = newBook()
    const chapter = addBookChapter(libraryDir, folderName, null)

    const deletedAt = trashBookItem(libraryDir, folderName, chapter.itemId)
    expect(titles(folderName)).toEqual([])

    restoreBookItem(libraryDir, folderName, chapter.itemId, deletedAt)
    expect(titles(folderName)).toEqual(['Capítulo', '  Cena'])
  })

  it('desfazer exige a data certa da exclusão', () => {
    const folderName = newBook()
    const chapter = addBookChapter(libraryDir, folderName, null)
    trashBookItem(libraryDir, folderName, chapter.itemId)

    expect(() => restoreBookItem(libraryDir, folderName, chapter.itemId, '2000-01-01T00:00:00.000Z')).toThrow(
      StructureError
    )
    expect(() => restoreBookItem(libraryDir, folderName, chapter.itemId, null)).toThrow(StructureError)
    expect(titles(folderName)).toEqual([])
  })
})
