import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import type { RichTextDoc } from '../../shared/rich-text'
import { findInText } from '../../shared/search'
import { createBookFile } from '../storage/book-file'
import { removeTempDir } from '../test-helpers'
import { addChapter, addScene, saveSceneText, trashItem } from './manuscript-service'
import { searchText, snippetAround } from './text-search-service'

const info: BookInfo = {
  title: 'O Último Dragão',
  author: 'Camila',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}

let dir: string
let db: DatabaseSync

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  db = createBookFile(join(dir, 'livro.inkbound'), info)
})

afterEach(async () => {
  db.close()
  await removeTempDir(dir)
})

const doc = (...paragraphs: string[]): RichTextDoc => ({
  type: 'doc',
  content: paragraphs.map((text) => (text ? { type: 'paragraph', content: [{ type: 'text', text }] } : { type: 'paragraph' }))
})

describe('achar no texto sem maiúsculas nem acentos', () => {
  it('devolve o lugar no texto original', () => {
    expect(findInText('A CANÇÃO da manhã', 'cancao')).toEqual({ start: 2, end: 8 })
    expect(findInText('manhã de chuva', 'MANHA DE')).toEqual({ start: 0, end: 8 })
    expect(findInText('sem nada', 'chuva')).toBeNull()
    expect(findInText('lanterna, lanterna', 'lanterna', 1)).toEqual({ start: 10, end: 18 })
    expect(findInText('qualquer', '   ')).toBeNull()
  })

  it('o pedaço em volta, com "…" quando corta', () => {
    const text = 'a'.repeat(50) + 'LANTERNA' + 'b'.repeat(50)
    expect(snippetAround(text, 50, 58)).toBe(`…${'a'.repeat(40)}LANTERNA${'b'.repeat(40)}…`)
    expect(snippetAround('curto e grosso', 0, 5)).toBe('curto e grosso')
  })
})

describe('busca rápida no manuscrito', () => {
  it('um resultado por parágrafo, na ordem do livro, com o parágrafo e a cena (quando há mais de uma)', () => {
    const first = addChapter(db, null)
    const second = addChapter(db, null)
    const extra = addScene(db, second.chapterId)
    saveSceneText(db, first.sceneId, 'pt-BR', doc('O quarto estava em silêncio.', '', 'A lanterna e outra lanterna.'))
    saveSceneText(db, second.sceneId, 'pt-BR', doc('Sem nada aqui.'))
    saveSceneText(db, extra, 'pt-BR', doc('As LANTERNAS da cidade.'))
    saveSceneText(db, first.sceneId, 'en-US', doc('The lantern.'))

    expect(searchText(db, 'pt-BR', 'lantern').map((hit) => [hit.chapterNumber, hit.sceneNumber, hit.paragraph, hit.snippet])).toEqual([
      [1, null, 3, 'A lanterna e outra lanterna.'],
      [2, 2, 1, 'As LANTERNAS da cidade.']
    ])
    expect(searchText(db, 'en-US', 'lantern')).toHaveLength(1)
  })

  it('busca curta não procura; cena na lixeira fica de fora', () => {
    const chapter = addChapter(db, null)
    saveSceneText(db, chapter.sceneId, 'pt-BR', doc('ao ar livre'))
    expect(searchText(db, 'pt-BR', 'ar')).toEqual([])
    expect(searchText(db, 'pt-BR', 'livre')).toHaveLength(1)
    trashItem(db, chapter.chapterId)
    expect(searchText(db, 'pt-BR', 'livre')).toEqual([])
  })
})
