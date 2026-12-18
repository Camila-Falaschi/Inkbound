import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import { createBookFile } from '../storage/book-file'
import { MIGRATIONS } from '../storage/migrations'
import { removeTempDir } from '../test-helpers'
import type { RichTextDoc, RichTextNode } from '../../shared/rich-text'
import {
  addComment,
  commentPlaces,
  editComment,
  listLanguageComments,
  listSceneComments,
  resolveComment,
  restoreComment,
  trashComment
} from './comment-service'
import { addChapter, restoreItem, saveSceneText, StructureError, trashItem } from './manuscript-service'

const info: BookInfo = {
  title: 'O Último Dragão',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}

let dir: string
let db: DatabaseSync
let sceneId: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  db = createBookFile(join(dir, 'livro.inkbound'), info)
  sceneId = addChapter(db, null).sceneId
})

afterEach(async () => {
  db.close()
  await removeTempDir(dir)
})

const now = new Date('2026-11-05T10:00:00.000Z')

describe('comentários', () => {
  it('a migração 5 existe (livros antigos ganham a tabela ao abrir)', () => {
    expect(MIGRATIONS.find((migration) => migration.version === 5)?.name).toBe('005_comments')
  })

  it('cria um comentário num trecho e devolve como ficou gravado', () => {
    const comment = addComment(
      db,
      sceneId,
      'pt-BR',
      { kind: 'later', body: '  Talvez deixar esta reação mais sutil. ', quote: ' O quarto  estava\nem silêncio. ' },
      now
    )
    expect(comment).toEqual({
      id: expect.any(String),
      sceneId,
      language: 'pt-BR',
      kind: 'later',
      body: 'Talvez deixar esta reação mais sutil.',
      quote: 'O quarto estava em silêncio.',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      resolvedAt: null
    })
    expect(listSceneComments(db, sceneId, 'pt-BR')).toEqual([comment])
  })

  it('cada idioma tem os seus comentários', () => {
    addComment(db, sceneId, 'pt-BR', { kind: 'general', body: 'Em português.', quote: '' })
    addComment(db, sceneId, 'en-US', { kind: 'music', body: 'In English.', quote: '' })
    expect(listSceneComments(db, sceneId, 'pt-BR').map((c) => c.body)).toEqual(['Em português.'])
    expect(listSceneComments(db, sceneId, 'en-US').map((c) => c.body)).toEqual(['In English.'])
  })

  it('recusa tipo desconhecido, comentário vazio e cena que não existe', () => {
    expect(() => addComment(db, sceneId, 'pt-BR', { kind: 'reference', body: 'x', quote: '' })).toThrow(StructureError)
    expect(() => addComment(db, sceneId, 'pt-BR', { kind: 'general', body: '   ', quote: '' })).toThrow(/Escreva/)
    expect(() => addComment(db, 'nao-existe', 'pt-BR', { kind: 'general', body: 'x', quote: '' })).toThrow(
      StructureError
    )
  })

  it('guarda no máximo 400 caracteres do trecho', () => {
    const comment = addComment(db, sceneId, 'pt-BR', { kind: 'general', body: 'x', quote: 'a'.repeat(600) })
    expect(comment.quote).toHaveLength(400)
  })

  it('editar muda o tipo e o texto; a data de criação fica', () => {
    const comment = addComment(db, sceneId, 'pt-BR', { kind: 'general', body: 'Antes.', quote: 'trecho' }, now)
    const later = new Date('2026-11-06T10:00:00.000Z')
    const edited = editComment(db, comment.id, { kind: 'research', body: 'Depois.' }, later)
    expect([edited.kind, edited.body, edited.quote, edited.createdAt, edited.updatedAt]).toEqual([
      'research',
      'Depois.',
      'trecho',
      now.toISOString(),
      later.toISOString()
    ])
  })

  it('resolver guarda a data; reabrir tira', () => {
    const comment = addComment(db, sceneId, 'pt-BR', { kind: 'general', body: 'x', quote: '' })
    expect(resolveComment(db, comment.id, true, now).resolvedAt).toBe(now.toISOString())
    expect(resolveComment(db, comment.id, false, now).resolvedAt).toBeNull()
  })

  it('excluir tira da lista; o Desfazer (com a mesma data) devolve', () => {
    const comment = addComment(db, sceneId, 'pt-BR', { kind: 'general', body: 'x', quote: '' })
    const deletedAt = trashComment(db, comment.id, now)
    expect(listSceneComments(db, sceneId, 'pt-BR')).toEqual([])
    expect(() => editComment(db, comment.id, { kind: 'general', body: 'y' })).toThrow(StructureError)
    expect(() => restoreComment(db, comment.id, 'outra-data')).toThrow(StructureError)
    restoreComment(db, comment.id, deletedAt)
    expect(listSceneComments(db, sceneId, 'pt-BR').map((c) => c.id)).toEqual([comment.id])
  })
})

// Um trecho de texto com a marca de um comentário, como o editor grava.
function marked(text: string, commentId: string): RichTextNode {
  return { type: 'text', text, marks: [{ type: 'bold' }, { type: 'comment', attrs: { commentId } }] }
}

function paragraph(...content: RichTextNode[]): RichTextNode {
  return content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' }
}

describe('lugar dos comentários no texto', () => {
  it('o parágrafo (contando os vazios, como o lado a lado) e as letras antes', () => {
    const doc: RichTextDoc = {
      type: 'doc',
      content: [
        paragraph({ type: 'text', text: 'Abc' }),
        paragraph(),
        paragraph({ type: 'text', text: 'De' }, { type: 'hardBreak' }, marked('fg', 'c1')),
        paragraph(marked('h', 'c2'), marked('i', 'c1'))
      ]
    }
    expect(commentPlaces(doc)).toEqual(
      new Map([
        // "Abc" + passagem (4) · vazio + passagem (1) · "De" + quebra (3)
        ['c1', { paragraph: 3, offset: 8 }],
        // ... + "fg" + passagem (3)
        ['c2', { paragraph: 4, offset: 11 }]
      ])
    )
  })

  it('a linha que separa ideias não conta como parágrafo', () => {
    const doc: RichTextDoc = {
      type: 'doc',
      content: [paragraph({ type: 'text', text: 'Abc' }), { type: 'horizontalRule' }, paragraph(marked('d', 'c1'))]
    }
    expect(commentPlaces(doc).get('c1')?.paragraph).toBe(2)
  })

  it('sem texto, ninguém tem lugar', () => {
    expect(commentPlaces(null).size).toBe(0)
  })
})

describe('comentários do livro', () => {
  it('lista os de um idioma, com o lugar do trecho; sem a marca no texto, o lugar é null', () => {
    const kept = addComment(db, sceneId, 'pt-BR', { kind: 'later', body: 'Fica.', quote: 'Abc' }, now)
    const gone = addComment(db, sceneId, 'pt-BR', { kind: 'music', body: 'Saiu.', quote: 'Xyz' }, now)
    addComment(db, sceneId, 'en-US', { kind: 'general', body: 'In English.', quote: '' }, now)
    saveSceneText(db, sceneId, 'pt-BR', { type: 'doc', content: [paragraph({ type: 'text', text: 'Um. ' }, marked('Abc', kept.id))] })

    expect(listLanguageComments(db, 'pt-BR')).toEqual([
      { ...kept, place: { paragraph: 1, offset: 4 } },
      { ...gone, place: null }
    ])
    expect(listLanguageComments(db, 'en-US').map((c) => c.body)).toEqual(['In English.'])
  })

  it('os resolvidos vêm junto; os excluídos e os de cenas na lixeira, não', () => {
    const resolved = addComment(db, sceneId, 'pt-BR', { kind: 'general', body: 'Resolvido.', quote: '' }, now)
    resolveComment(db, resolved.id, true, now)
    const trashed = addComment(db, sceneId, 'pt-BR', { kind: 'general', body: 'Excluído.', quote: '' }, now)
    trashComment(db, trashed.id, now)
    const other = addChapter(db, null)
    addComment(db, other.sceneId, 'pt-BR', { kind: 'general', body: 'No capítulo excluído.', quote: '' }, now)
    const deletedAt = trashItem(db, other.chapterId, now)

    expect(listLanguageComments(db, 'pt-BR').map((c) => c.body)).toEqual(['Resolvido.'])
    restoreItem(db, other.chapterId, deletedAt)
    expect(listLanguageComments(db, 'pt-BR').map((c) => c.body)).toEqual(['Resolvido.', 'No capítulo excluído.'])
  })
})
