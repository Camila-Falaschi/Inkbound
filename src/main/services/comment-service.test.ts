import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import { createBookFile } from '../storage/book-file'
import { MIGRATIONS } from '../storage/migrations'
import { removeTempDir } from '../test-helpers'
import {
  addComment,
  editComment,
  listSceneComments,
  resolveComment,
  restoreComment,
  trashComment
} from './comment-service'
import { addChapter, StructureError } from './manuscript-service'

const info: BookInfo = {
  title: 'O Último Dragão',
  author: 'Camila',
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
    expect(MIGRATIONS.at(-1)?.name).toBe('005_comments')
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
