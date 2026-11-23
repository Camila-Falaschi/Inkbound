import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import type { RichTextDoc } from '../../shared/rich-text'
import { createBookFile } from '../storage/book-file'
import { removeTempDir } from '../test-helpers'
import { bookChapterTexts, chapterAppearances, namePattern, type ChapterText } from './appearances'
import { addChapter, addScene, saveSceneText, trashItem } from './manuscript-service'

describe('achar o nome no texto', () => {
  const finds = (names: string[], text: string) => namePattern(names)?.test(text) ?? false

  it('palavra inteira: "Lu" não conta em "Luz" nem em "Luna"', () => {
    expect(finds(['Lu'], 'Lu riu.')).toBe(true)
    expect(finds(['Lu'], 'A luz e Luna.')).toBe(false)
    expect(finds(['Lu'], '— Lu?')).toBe(true)
    expect(finds(['Arken'], 'o mapa d’Arken')).toBe(true)
  })

  it('escrito igual: maiúsculas e acentos contam', () => {
    expect(finds(['Rosa'], 'uma rosa vermelha')).toBe(false)
    expect(finds(['Rosa'], 'Rosa chegou.')).toBe(true)
    expect(finds(['Élias'], 'Elias chegou.')).toBe(false)
  })

  it('nome com espaço aceita quebra de linha no meio; sinais do nome não viram regra', () => {
    expect(finds(['a cartógrafa'], 'era a\ncartógrafa da vila')).toBe(true)
    expect(finds(['Dr. K'], 'o Dr. K voltou')).toBe(true)
    expect(finds(['Dr. K'], 'o Drx K voltou')).toBe(false)
  })

  it('sem nome, não procura nada', () => {
    expect(namePattern(['', '  '])).toBeNull()
  })
})

describe('aparições por capítulo', () => {
  const chapters: ChapterText[] = [
    { id: 'c1', number: 1, title: 'A Partida', scenes: [{ id: 's1', text: 'Luna olhou o mar.' }] },
    { id: 'c2', number: 2, title: '', scenes: [{ id: 's2', text: 'Ninguém.' }, { id: 's3', text: 'E então, Lu.' }] },
    { id: 'c3', number: 3, title: '', scenes: [] }
  ]

  it('marca os capítulos onde aparece e abre na primeira cena com o nome', () => {
    expect(chapterAppearances(chapters, ['Luna', 'Lu'])).toEqual([
      { chapterId: 'c1', number: 1, title: 'A Partida', sceneId: 's1', appears: true },
      { chapterId: 'c2', number: 2, title: '', sceneId: 's3', appears: true },
      { chapterId: 'c3', number: 3, title: '', sceneId: null, appears: false }
    ])
  })

  it('sem aparecer, abre a primeira cena do capítulo', () => {
    expect(chapterAppearances(chapters, ['Kael']).map((item) => [item.sceneId, item.appears])).toEqual([
      ['s1', false],
      ['s2', false],
      [null, false]
    ])
  })
})

describe('o texto do livro para a conta', () => {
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

  const doc = (text: string): RichTextDoc => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })

  it('cada capítulo com as cenas, no idioma pedido; capítulos na lixeira ficam de fora', () => {
    const first = addChapter(db, null)
    const extra = addScene(db, first.chapterId)
    saveSceneText(db, first.sceneId, 'pt-BR', doc('Luna partiu.'))
    saveSceneText(db, extra, 'pt-BR', doc('Kael ficou.'))
    saveSceneText(db, first.sceneId, 'en-US', doc('Luna left.'))
    const gone = addChapter(db, null)
    saveSceneText(db, gone.sceneId, 'pt-BR', doc('Luna voltou.'))
    trashItem(db, gone.chapterId)
    const last = addChapter(db, null)

    expect(bookChapterTexts(db, 'pt-BR')).toEqual([
      {
        id: first.chapterId,
        number: 1,
        title: '',
        scenes: [
          { id: first.sceneId, text: 'Luna partiu.' },
          { id: extra, text: 'Kael ficou.' }
        ]
      },
      { id: last.chapterId, number: 2, title: '', scenes: [{ id: last.sceneId, text: '' }] }
    ])
    expect(bookChapterTexts(db, 'en-US')[0]?.scenes[0]?.text).toBe('Luna left.')
  })
})
