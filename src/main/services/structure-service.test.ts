import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo, Language } from '../../shared/book'
import type { StructureNode } from '../../shared/manuscript'
import { StorageError } from '../storage/errors'
import { removeTempDir } from '../test-helpers'
import { createBook, withBook } from './library-service'
import { getStructure, StructureError } from './manuscript-service'
import {
  addBookChapter,
  addBookPart,
  addBookScene,
  getBookSceneHistory,
  getBookSceneText,
  getBookSceneVersion,
  getBookStructure,
  moveBookItem,
  nameBookSceneVersion,
  renameBookItem,
  restoreBookItem,
  restoreBookSceneVersion,
  saveBookSceneText,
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

afterEach(async () => {
  await removeTempDir(libraryDir)
})

function newBook(bookInfo: BookInfo = info): string {
  const result = createBook(libraryDir, bookInfo)
  if (result.status !== 'created') throw new Error('o livro de teste não foi criado')
  return result.folderName
}

// Títulos da árvore num idioma, um por linha, com recuo por nível (ex.: "  Capítulo · O Começo").
function titles(folderName: string, language: Language = 'pt-BR'): string[] {
  const names = { part: 'Parte', chapter: 'Capítulo', scene: 'Cena' }
  const lines: string[] = []
  const walk = (nodes: StructureNode[], depth: number) => {
    for (const node of nodes) {
      lines.push(`${'  '.repeat(depth)}${names[node.kind]}${node.title ? ` · ${node.title}` : ''}`)
      walk(node.children, depth + 1)
    }
  }
  walk(getBookStructure(libraryDir, folderName, language), 0)
  return lines
}

describe('getBookStructure', () => {
  it('livro novo: árvore vazia', () => {
    const folderName = newBook()
    expect(getBookStructure(libraryDir, folderName, 'pt-BR')).toEqual([])
  })

  it('recusa um idioma que o livro não tem', () => {
    const folderName = newBook({ ...info, languages: ['en-US'] })
    expect(getBookStructure(libraryDir, folderName, 'en-US')).toEqual([])
    expect(() => getBookStructure(libraryDir, folderName, 'pt-BR')).toThrow(StructureError)
    expect(() => getBookStructure(libraryDir, folderName, 'fr-FR')).toThrow(StructureError)
    expect(() => getBookStructure(libraryDir, folderName, 42)).toThrow(StructureError)
  })

  it('recusa um nome de pasta que sai da biblioteca', () => {
    expect(() => getBookStructure(libraryDir, '..\\..\\Windows', 'pt-BR')).toThrow(StorageError)
    expect(() => getBookStructure(libraryDir, 42, 'pt-BR')).toThrow(StorageError)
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

    const [partNode] = getBookStructure(libraryDir, folderName, 'pt-BR')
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
  it('grava o título no idioma pedido; o outro idioma fica como estava', () => {
    const folderName = newBook()
    const chapter = addBookChapter(libraryDir, folderName, null)
    renameBookItem(libraryDir, folderName, 'pt-BR', chapter.itemId, '  O Começo  ')

    expect(titles(folderName)).toEqual(['Capítulo · O Começo', '  Cena'])
    // Confere direto no arquivo: o título em inglês continua vazio.
    const english = withBook(libraryDir, folderName, (db) => getStructure(db, 'en-US'))
    expect(english[0]?.title).toBe('')

    renameBookItem(libraryDir, folderName, 'en-US', chapter.itemId, 'The Beginning')
    expect(titles(folderName, 'en-US')).toEqual(['Capítulo · The Beginning', '  Cena'])
    expect(titles(folderName, 'pt-BR')).toEqual(['Capítulo · O Começo', '  Cena'])
  })

  it('recusa título que não é texto e idioma que o livro não tem', () => {
    const folderName = newBook({ ...info, languages: ['pt-BR'] })
    const chapter = addBookChapter(libraryDir, folderName, null)
    expect(() => renameBookItem(libraryDir, folderName, 'pt-BR', chapter.itemId, 42)).toThrow(StructureError)
    expect(() => renameBookItem(libraryDir, folderName, 'en-US', chapter.itemId, 'No')).toThrow(StructureError)
  })
})

describe('mover', () => {
  it('sobe e desce entre os irmãos', () => {
    const folderName = newBook()
    const first = addBookChapter(libraryDir, folderName, null)
    const second = addBookChapter(libraryDir, folderName, null)
    renameBookItem(libraryDir, folderName, 'pt-BR', first.itemId, 'Primeiro')
    renameBookItem(libraryDir, folderName, 'pt-BR', second.itemId, 'Segundo')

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

describe('texto por idioma', () => {
  const doc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })

  it('cada idioma tem o seu texto', () => {
    const folderName = newBook()
    const { sceneId } = addBookChapter(libraryDir, folderName, null)
    expect(saveBookSceneText(libraryDir, folderName, 'en-US', sceneId, doc('Once upon a time'))).toBe(4)
    expect(getBookSceneText(libraryDir, folderName, 'pt-BR', sceneId)).toEqual({ doc: null, wordCount: 0 })
    expect(getBookSceneText(libraryDir, folderName, 'en-US', sceneId).wordCount).toBe(4)
  })

  it('recusa idioma que o livro não tem e texto fora do formato do editor', () => {
    const folderName = newBook({ ...info, languages: ['pt-BR'] })
    const { sceneId } = addBookChapter(libraryDir, folderName, null)
    expect(() => saveBookSceneText(libraryDir, folderName, 'en-US', sceneId, doc('No'))).toThrow(StructureError)
    expect(() => getBookSceneText(libraryDir, folderName, 'en-US', sceneId)).toThrow(StructureError)
    expect(() => saveBookSceneText(libraryDir, folderName, 'pt-BR', sceneId, '<p>html</p>')).toThrow(StructureError)
  })
})

describe('histórico de versões (pedidos da tela)', () => {
  const doc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })

  it('dar nome, listar, ler e restaurar uma versão', () => {
    const folderName = newBook()
    const { sceneId } = addBookChapter(libraryDir, folderName, null)
    saveBookSceneText(libraryDir, folderName, 'pt-BR', sceneId, doc('Primeiro rascunho.'))
    nameBookSceneVersion(libraryDir, folderName, 'pt-BR', sceneId, 'Rascunho')
    saveBookSceneText(libraryDir, folderName, 'pt-BR', sceneId, doc('Texto novo.'))

    const { versions } = getBookSceneHistory(libraryDir, folderName, 'pt-BR', sceneId)
    expect(versions.map((version) => version.name)).toEqual(['Rascunho'])
    expect(getBookSceneVersion(libraryDir, folderName, 'pt-BR', sceneId, versions[0]!.id)).toEqual(doc('Primeiro rascunho.'))

    restoreBookSceneVersion(libraryDir, folderName, 'pt-BR', sceneId, versions[0]!.id)
    expect(getBookSceneText(libraryDir, folderName, 'pt-BR', sceneId).doc).toEqual(doc('Primeiro rascunho.'))
  })

  it('recusa versão sem identificador válido e nome que não é texto', () => {
    const folderName = newBook()
    const { sceneId } = addBookChapter(libraryDir, folderName, null)
    for (const bad of ['1', 1.5, 0, -2, null]) {
      expect(() => getBookSceneVersion(libraryDir, folderName, 'pt-BR', sceneId, bad)).toThrow(StructureError)
      expect(() => restoreBookSceneVersion(libraryDir, folderName, 'pt-BR', sceneId, bad)).toThrow(StructureError)
    }
    expect(() => nameBookSceneVersion(libraryDir, folderName, 'pt-BR', sceneId, 42)).toThrow(StructureError)
  })
})
