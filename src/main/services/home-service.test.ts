import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo, CreateBookResult } from '../../shared/book'
import type { StructureNode } from '../../shared/manuscript'
import type { RichTextDoc } from '../../shared/rich-text'
import { removeTempDir } from '../test-helpers'
import { findContinueWriting, sceneWhere, stoppingPoint } from './home-service'
import { createBook, moveBookToShelf, withBook } from './library-service'
import { addChapter, addScene, renameItem, saveSceneText } from './manuscript-service'

let libraryDir: string

beforeEach(() => {
  libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
})

afterEach(async () => {
  await removeTempDir(join(libraryDir, '..'))
})

function book(title: string, languages: BookInfo['languages'] = ['pt-BR']): string {
  const result: CreateBookResult = createBook(libraryDir, { title, author: '', genre: '', languages, coverColor: 'green' })
  if (result.status !== 'created') throw new Error('o livro de teste não foi criado')
  return result.folderName
}

// Um texto do editor com um parágrafo por linha.
function doc(...paragraphs: string[]): RichTextDoc {
  return {
    type: 'doc',
    content: paragraphs.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] }))
  } as RichTextDoc
}

describe('a última frase (onde ela parou)', () => {
  it('pega a última frase do último parágrafo e vê se ficou pela metade', () => {
    expect(stoppingPoint(['Primeiro parágrafo.', 'A porta abriu. Então Mira'])).toEqual({
      sentence: 'Então Mira',
      midSentence: true
    })
    expect(stoppingPoint(['— Você não pode pegar uma tempestade emprestada. — Olhe só.”'])).toEqual({
      sentence: '— Olhe só.”',
      midSentence: false
    })
    expect(stoppingPoint(['Será? Sim!'])).toEqual({ sentence: 'Sim!', midSentence: false })
    expect(stoppingPoint([])).toBeNull()
  })

  it('frase longa é encurtada no fim de uma palavra', () => {
    const long = 'Ela atravessou a ponte velha devagar, contando as tábuas soltas uma a uma, sem olhar para baixo nem para trás'
    const point = stoppingPoint([long])
    expect(point?.midSentence).toBe(true)
    expect(point?.sentence.endsWith('…')).toBe(true)
    expect(point!.sentence.length).toBeLessThanOrEqual(91)
    expect(long.startsWith(point!.sentence.slice(0, -1))).toBe(true)
  })
})

describe('onde fica a cena', () => {
  const scene = (id: string, number: number): StructureNode => ({
    id,
    kind: 'scene',
    title: '',
    number,
    wordCount: 0,
    children: []
  })
  const nodes: StructureNode[] = [
    {
      id: 'p1',
      kind: 'part',
      title: 'A Partida',
      number: 1,
      wordCount: 0,
      children: [
        { id: 'c1', kind: 'chapter', title: '', number: 1, wordCount: 0, children: [scene('s1', 1)] },
        { id: 'c2', kind: 'chapter', title: 'Cinzas', number: 2, wordCount: 0, children: [scene('s2', 1), scene('s3', 2)] }
      ]
    }
  ]

  it('capítulo com título, sem título e com mais de uma cena', () => {
    expect(sceneWhere(nodes, 's1')).toBe('Capítulo 1')
    expect(sceneWhere(nodes, 's3')).toBe('Capítulo 2, Cinzas · Cena 2')
    expect(sceneWhere(nodes, 'outra')).toBeNull()
  })
})

describe('Continuar escrevendo', () => {
  it('sem texto em nenhum livro: nada a continuar', () => {
    book('O Faroleiro')
    expect(findContinueWriting(libraryDir)).toBeNull()
  })

  it('a cena salva por último, entre todos os livros fora dos Arquivados', () => {
    const dragon = book('O Último Dragão', ['pt-BR', 'en-US'])
    const lighthouse = book('O Faroleiro')
    const old = book('Rascunho antigo')

    let lastScene = ''
    withBook(libraryDir, dragon, (db) => {
      const one = addChapter(db, null)
      saveSceneText(db, one.sceneId, 'pt-BR', doc('Era uma vez.'), new Date('2026-12-01T10:00:00Z'))
      const four = addChapter(db, null)
      renameItem(db, four.chapterId, 'en-US', 'Ashes', new Date('2026-12-01T10:00:00Z'))
      lastScene = addScene(db, four.chapterId)
      // O texto mais novo de todos, em inglês.
      saveSceneText(db, lastScene, 'en-US', doc('The door opened. Then Mira'), new Date('2026-12-07T21:00:00Z'))
    })
    withBook(libraryDir, lighthouse, (db) => {
      const one = addChapter(db, null)
      saveSceneText(db, one.sceneId, 'pt-BR', doc('Mais antigo.'), new Date('2026-12-05T10:00:00Z'))
    })
    // Um livro arquivado com um texto ainda mais novo não conta.
    withBook(libraryDir, old, (db) => {
      const one = addChapter(db, null)
      saveSceneText(db, one.sceneId, 'pt-BR', doc('Arquivado.'), new Date('2026-12-08T09:00:00Z'))
    })
    moveBookToShelf(libraryDir, old, 'archived')

    const found = findContinueWriting(libraryDir)
    expect(found).toMatchObject({
      folderName: dragon,
      language: 'en-US',
      sceneId: lastScene,
      where: 'Capítulo 2, Ashes · Cena 2',
      lastSentence: 'Then Mira',
      midSentence: true
    })
    expect(found?.book.title).toBe('O Último Dragão')
  })
})
