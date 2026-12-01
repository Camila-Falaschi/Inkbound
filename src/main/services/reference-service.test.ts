import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import type { RichTextDoc, RichTextNode } from '../../shared/rich-text'
import { createBookFile } from '../storage/book-file'
import { removeTempDir } from '../test-helpers'
import { addChapter, addScene, saveSceneText, trashItem } from './manuscript-service'
import { listLanguageReferences, referencesIn } from './reference-service'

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

const text = (value: string, marks?: RichTextNode['marks']): RichTextNode => ({ type: 'text', text: value, marks })
const link = (referenceId: string, targetId: string) => [{ type: 'reference', attrs: { referenceId, targetId } }]
const paragraph = (...content: RichTextNode[]): RichTextNode => ({ type: 'paragraph', content })
const doc = (...content: RichTextNode[]): RichTextDoc => ({ type: 'doc', content })

describe('referências num texto', () => {
  it('na ordem, com o parágrafo (contando os vazios) e o trecho; negrito no meio não divide', () => {
    const found = referencesIn(
      doc(
        paragraph(text('O quarto estava em silêncio.')),
        { type: 'paragraph' },
        paragraph(
          text('Naquela ', link('r1', 'cap3')),
          text('noite', [{ type: 'bold' }, ...link('r1', 'cap3')]),
          text(', a '),
          text('cidade', link('r2', 'cena2'))
        )
      )
    )
    expect(found).toEqual([
      { referenceId: 'r1', targetId: 'cap3', paragraph: 3, quote: 'Naquela noite' },
      { referenceId: 'r2', targetId: 'cena2', paragraph: 3, quote: 'cidade' }
    ])
  })

  it('um trecho que passa de um parágrafo para o outro fica um só, no parágrafo do começo', () => {
    expect(referencesIn(doc(paragraph(text('fim de um', link('r1', 'c'))), paragraph(text('começo', link('r1', 'c')))))).toEqual([
      { referenceId: 'r1', targetId: 'c', paragraph: 1, quote: 'fim de um começo' }
    ])
    expect(referencesIn(null)).toEqual([])
  })
})

describe('referências do livro', () => {
  it('na ordem do livro, só do idioma pedido e sem o que está na lixeira', () => {
    const first = addChapter(db, null)
    const second = addChapter(db, null)
    const extraScene = addScene(db, second.chapterId)
    saveSceneText(db, second.sceneId, 'pt-BR', doc(paragraph(text('lá', link('r2', first.chapterId)))))
    saveSceneText(db, first.sceneId, 'pt-BR', doc(paragraph(text('aqui', link('r1', second.chapterId)))))
    saveSceneText(db, first.sceneId, 'en-US', doc(paragraph(text('here', link('r3', second.chapterId)))))
    saveSceneText(db, extraScene, 'pt-BR', doc(paragraph(text('sumiu', link('r4', first.chapterId)))))
    trashItem(db, extraScene)

    expect(listLanguageReferences(db, 'pt-BR').map((item) => [item.referenceId, item.chapterNumber, item.quote])).toEqual([
      ['r1', 1, 'aqui'],
      ['r2', 2, 'lá']
    ])
    expect(listLanguageReferences(db, 'en-US').map((item) => item.referenceId)).toEqual(['r3'])
  })
})
