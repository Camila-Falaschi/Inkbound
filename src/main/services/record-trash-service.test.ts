import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import { createBookFile } from '../storage/book-file'
import { removeTempDir } from '../test-helpers'
import { addCharacter, listCharacters, saveCharacter, trashCharacter } from './character-service'
import { addComment, trashComment } from './comment-service'
import { addChapter, StructureError } from './manuscript-service'
import { addNote, listNotes, saveNote, trashNote } from './note-service'
import { addPlace, savePlace, trashPlace } from './place-service'
import { listTrashedRecords, restoreRecord } from './record-trash-service'
import { addEvent, saveEvent, trashEvent } from './timeline-service'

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

const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 10, minute))

describe('lixeira: personagens, lugares, eventos, notas e comentários', () => {
  it('lista o que foi excluído, o mais recente primeiro, com o nome e a linha a mais', () => {
    const { id: kael } = addCharacter(db, at(0))
    saveCharacter(db, kael, { name: 'Kael', role: 'Irmão da Luna', summary: '', aliases: [], main: false, fields: [], notes: '' })
    const { id: arken } = addPlace(db, at(0))
    savePlace(db, arken, { name: 'Arken', kind: 'Cidade portuária', fields: [], notes: '' }, at(0))
    const { id: war } = addEvent(db, -300, at(0))
    saveEvent(db, war, { title: 'Os primeiros reis', year: -300, when: '', notes: '' }, at(0))
    const { id: note } = addNote(db, at(0))
    saveNote(db, note, { body: 'E se a Mira\nsempre soube?', chapterIds: [], characterIds: [], eventIds: [], placeIds: [] }, at(0))
    const { sceneId } = addChapter(db, null)
    const pt = addComment(db, sceneId, 'pt-BR', { kind: 'later', body: 'Mais sutil', quote: 'O quarto' }, at(0))
    const en = addComment(db, sceneId, 'en-US', { kind: 'general', body: 'Subtler', quote: 'The room' }, at(0))
    addCharacter(db, at(0)) // fora da lixeira: não aparece
    trashNote(db, addNote(db, at(0)).id, at(7)) // nota vazia (descartada sozinha): não aparece

    trashCharacter(db, kael, at(1))
    trashPlace(db, arken, at(2))
    trashEvent(db, war, at(3))
    trashNote(db, note, at(4))
    trashComment(db, pt.id, at(5))
    trashComment(db, en.id, at(6))

    expect(listTrashedRecords(db, 'pt-BR').map((item) => [item.kind, item.label, item.detail])).toEqual([
      ['comment', 'Mais sutil', 'O quarto'],
      ['note', 'E se a Mira sempre soube?', ''],
      ['event', 'Os primeiros reis', 'Ano -300'],
      ['place', 'Arken', 'Cidade portuária'],
      ['character', 'Kael', 'Irmão da Luna']
    ])
    // Os comentários são do idioma pedido.
    expect(listTrashedRecords(db, 'en-US').filter((item) => item.kind === 'comment').map((item) => item.label)).toEqual([
      'Subtler'
    ])
  })

  it('restaurar pelo tipo, com a data da exclusão; tipo desconhecido é recusado', () => {
    const { id: kael } = addCharacter(db, at(0))
    const { id: note } = addNote(db, at(0))
    const kaelGone = trashCharacter(db, kael, at(1))
    const noteGone = trashNote(db, note, at(2))
    restoreRecord(db, 'character', kael, kaelGone)
    restoreRecord(db, 'note', note, noteGone)
    expect(listCharacters(db).map((item) => item.id)).toEqual([kael])
    expect(listNotes(db).map((item) => item.id)).toEqual([note])
    expect(listTrashedRecords(db, 'pt-BR')).toEqual([])
    expect(() => restoreRecord(db, 'dragão', kael, kaelGone)).toThrow(StructureError)
    expect(() => restoreRecord(db, 'character', kael, 'outra data')).toThrow(StructureError)
  })
})
