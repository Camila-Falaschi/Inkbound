import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BookInfo, CreateBookResult } from '../../shared/book'
import type { StructureNode } from '../../shared/manuscript'
import type { RichTextDoc } from '../../shared/rich-text'
import { removeTempDir } from '../test-helpers'
import { findContinueWriting, pastWritingWeek, sceneWhere, stoppingPoint } from './home-service'
import { addSeed, noteWritingDay, openSeedStory, saveSeedStoryText } from './library-data-service'
import { bookFilePath, createBook, moveBookToShelf, withBook } from './library-service'
import { addChapter, addScene, nameCurrentVersion, renameItem, saveSceneText } from './manuscript-service'

let libraryDir: string

beforeEach(() => {
  libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
})

afterEach(async () => {
  await removeTempDir(join(libraryDir, '..'))
})

function book(title: string, languages: BookInfo['languages'] = ['pt-BR']): string {
  const result: CreateBookResult = createBook(libraryDir, { title, genre: '', languages, coverColor: 'green' })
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

describe('as semanas de antes, na constelação', () => {
  const now = new Date(2026, 11, 24, 10)
  const written = (weeksAgo: number) =>
    pastWritingWeek(libraryDir, weeksAgo, now)
      .week.filter((day) => day.wrote)
      .map((day) => day.date)

  it('junta os dias anotados, o histórico dos livros e as histórias do quadro', () => {
    const dragon = book('O Último Dragão')
    withBook(libraryDir, dragon, (db) => {
      const { sceneId } = addChapter(db, null)
      // Um salvamento mais de uma hora depois da última versão guarda outra, com a data dele.
      // O primeiro de todos não guarda nenhuma: 18 de outubro não fica registrado.
      saveSceneText(db, sceneId, 'pt-BR', doc('E'), new Date(2026, 9, 18, 20))
      saveSceneText(db, sceneId, 'pt-BR', doc('Era'), new Date(2026, 9, 20, 23, 30))
      saveSceneText(db, sceneId, 'pt-BR', doc('Era uma'), new Date(2026, 11, 2, 0, 10))
      saveSceneText(db, sceneId, 'pt-BR', doc('Era uma vez.'), new Date(2026, 11, 4, 15))
      // Dar nome a uma versão não é escrever.
      nameCurrentVersion(db, sceneId, 'pt-BR', 'Primeira', new Date(2026, 11, 7, 12))
    })
    const old = book('Rascunho antigo')
    withBook(libraryDir, old, (db) => {
      const { sceneId } = addChapter(db, null)
      saveSceneText(db, sceneId, 'pt-BR', doc('Arquivado também conta.'), new Date(2026, 11, 5, 9))
    })
    moveBookToShelf(libraryDir, old, 'archived')
    const seed = addSeed(libraryDir, { title: '', premise: 'Uma ideia.', size: 'short', fragmentIds: [] })
    openSeedStory(libraryDir, seed.id, new Date(2026, 11, 9, 20))
    saveSeedStoryText(libraryDir, seed.id, doc('A primeira carta.'), new Date(2026, 11, 9, 20))
    noteWritingDay(libraryDir, new Date(2026, 11, 17, 8))

    const last = pastWritingWeek(libraryDir, 1, now)
    expect(last.week.map((day) => day.date)).toEqual([
      '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'
    ])
    expect(written(1)).toEqual(['2026-12-17'])
    expect(written(2)).toEqual(['2026-12-04', '2026-12-05', '2026-12-09'])
    expect(written(3)).toEqual(['2026-12-02'])
    expect(last.hasEarlier).toBe(true)
    // O dia mais antigo de todos: 20 de outubro, às 23h30 do relógio dela.
    expect(written(9)).toEqual(['2026-10-20'])
    expect(pastWritingWeek(libraryDir, 9, now).hasEarlier).toBe(false)
  })

  it('biblioteca vazia: nenhum dia, e nada antes', () => {
    expect(written(1)).toEqual([])
    expect(pastWritingWeek(libraryDir, 1, now).hasEarlier).toBe(false)
  })

  it('um livro estragado não esconde os dias dos outros', () => {
    const good = book('O Faroleiro')
    withBook(libraryDir, good, (db) => {
      saveSceneText(db, addChapter(db, null).sceneId, 'pt-BR', doc('Luz.'), new Date(2026, 11, 15, 9))
    })
    const broken = book('Quebrado')
    writeFileSync(bookFilePath(libraryDir, broken)!, 'isto não é um livro')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(written(1)).toEqual(['2026-12-15'])
    } finally {
      warn.mockRestore()
    }
  })

  it('recusa um pedido que não é uma semana de antes', () => {
    for (const bad of [0, -1, 1.5, '1', null]) expect(() => pastWritingWeek(libraryDir, bad, now)).toThrow('inválido')
  })
})
