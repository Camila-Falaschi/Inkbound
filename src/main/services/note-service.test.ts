import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Book, BookInfo } from '../../shared/book'
import { compareNotes, type NoteLinks } from '../../shared/notes'
import { getBook } from '../repositories/book-repo'
import { createBookFile } from '../storage/book-file'
import { MIGRATIONS } from '../storage/migrations'
import { removeTempDir } from '../test-helpers'
import { addCharacter, restoreCharacter, saveCharacter, trashCharacter } from './character-service'
import { addChapter, StructureError } from './manuscript-service'
import { exportNotesMarkdown } from './markdown-export'
import { addNote, asNoteInput, listNotes, restoreNote, saveNote, trashNote } from './note-service'
import { addPlace, savePlace } from './place-service'
import { addEvent, saveEvent } from './timeline-service'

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

const monday = new Date('2026-11-30T10:00:00.000Z')
const tuesday = new Date('2026-12-01T10:00:00.000Z')

const noLinks: NoteLinks = { chapterIds: [], characterIds: [], eventIds: [], placeIds: [] }

/** O que o cartão manda: o texto e, se quiser, ligações. */
function input(body: string, links: Partial<NoteLinks> = {}) {
  return { body, ...noLinks, ...links }
}

describe('notas', () => {
  it('as migrações 14 e 15 existem (livros antigos ganham as tabelas ao abrir)', () => {
    expect(MIGRATIONS.filter((migration) => [14, 15].includes(migration.version)).map((m) => m.name)).toEqual([
      '014_notes',
      '015_note_links'
    ])
  })

  it('uma nota nova nasce vazia; salvar grava o texto sem os espaços do fim', () => {
    const note = addNote(db, monday)
    expect(note).toEqual({ id: note.id, body: '', ...noLinks, createdAt: monday.toISOString(), updatedAt: monday.toISOString() })
    const saved = saveNote(db, note.id, input('  Talvez a cidade caia antes do capítulo 10.\n\n'), tuesday)
    expect(saved).toMatchObject({ body: '  Talvez a cidade caia antes do capítulo 10.', updatedAt: tuesday.toISOString() })
    expect(listNotes(db)).toEqual([saved])
  })

  it('as mais novas primeiro, pela criação (editar não muda o lugar)', () => {
    const old = addNote(db, monday)
    const recent = addNote(db, tuesday)
    saveNote(db, old.id, input('editada agora'), new Date('2026-12-02T10:00:00.000Z'))
    expect(listNotes(db).map((note) => note.id)).toEqual([recent.id, old.id])
    expect([...listNotes(db)].reverse().sort(compareNotes).map((note) => note.id)).toEqual([recent.id, old.id])
  })

  it('excluir vai para a lixeira e o Desfazer traz de volta (só com a data certa)', () => {
    const { id } = addNote(db, monday)
    const deletedAt = trashNote(db, id, tuesday)
    expect(listNotes(db)).toEqual([])
    expect(() => saveNote(db, id, input('x'), tuesday)).toThrow(StructureError)
    expect(() => restoreNote(db, id, 'outra data', tuesday)).toThrow(StructureError)
    restoreNote(db, id, deletedAt, tuesday)
    expect(listNotes(db).map((note) => note.id)).toEqual([id])
  })

  it('confere o que chega: texto comprido demais é recusado; ids repetidos ou que não são texto saem', () => {
    const { id } = addNote(db, monday)
    expect(() => saveNote(db, id, input('x'.repeat(20_001)), tuesday)).toThrow(StructureError)
    expect(asNoteInput({ body: 'x', characterIds: ['a', 'a', 3, ''], placeIds: 'b' })).toEqual({
      body: 'x',
      ...noLinks,
      characterIds: ['a']
    })
  })
})

describe('ligações das notas', () => {
  function person(name: string): string {
    const { id } = addCharacter(db, monday)
    saveCharacter(db, id, { name, role: '', summary: '', aliases: [], main: false, fields: [], notes: '' })
    return id
  }
  function where(name: string): string {
    const { id } = addPlace(db, monday)
    savePlace(db, id, { name, kind: '', fields: [], notes: '' }, monday)
    return id
  }
  function happening(title: string, year: number): string {
    const { id } = addEvent(db, year, monday)
    saveEvent(db, id, { title, year, when: '', notes: '' }, monday)
    return id
  }
  const linksOf = (id: string) => {
    const found = listNotes(db).find((note) => note.id === id)
    return found && { chapterIds: found.chapterIds, characterIds: found.characterIds, eventIds: found.eventIds, placeIds: found.placeIds }
  }

  it('guarda as ligações na ordem em que foram ligadas; o que não existe (ou não é capítulo) sai', () => {
    const luna = person('Luna')
    const kael = person('Kael')
    const arken = where('Arken')
    const founding = happening('Fundação de Arken', 7)
    const chapter = addChapter(db, null)
    const { id } = addNote(db, monday)
    saveNote(
      db,
      id,
      input('E se a Mira sempre soube?', {
        chapterIds: [chapter.chapterId, chapter.sceneId], // uma cena não é capítulo
        characterIds: [kael, luna, 'nao-existe'],
        eventIds: [founding, kael], // um personagem não é evento
        placeIds: [arken]
      }),
      tuesday
    )
    expect(linksOf(id)).toEqual({ chapterIds: [chapter.chapterId], characterIds: [kael, luna], eventIds: [founding], placeIds: [arken] })
  })

  it('quem vai para a lixeira some da nota e volta com o Desfazer, mesmo se a nota for salva no meio', () => {
    const luna = person('Luna')
    const kael = person('Kael')
    const { id } = addNote(db, monday)
    saveNote(db, id, input('nota', { characterIds: [kael, luna] }), monday)
    const gone = trashCharacter(db, kael, tuesday)
    expect(linksOf(id)?.characterIds).toEqual([luna])
    saveNote(db, id, input('nota editada', { characterIds: [luna] }), tuesday)
    restoreCharacter(db, kael, gone)
    expect(linksOf(id)?.characterIds).toEqual([kael, luna])
  })
})

describe('notas em Markdown', () => {
  function book(): Book {
    const found = getBook(db)
    if (!found) throw new Error('sem livro')
    return found
  }

  it('sem notas (ou só vazias), não há arquivo', () => {
    expect(exportNotesMarkdown(db, book())).toBeNull()
    addNote(db, monday)
    expect(exportNotesMarkdown(db, book())).toBeNull()
  })

  it('as mais novas primeiro, cada uma com o dia em que foi criada e as ligações', () => {
    saveNote(db, addNote(db, monday).id, input('Pesquisar astronomia medieval.'), monday)
    const { id: luna } = addCharacter(db, monday)
    saveCharacter(db, luna, { name: 'Luna', role: '', summary: '', aliases: [], main: true, fields: [], notes: '' })
    addChapter(db, null)
    const second = addChapter(db, null)
    saveNote(
      db,
      addNote(db, tuesday).id,
      input('E se a Mira sempre soube da carta?\nPensar no cap. 3.', { chapterIds: [second.chapterId], characterIds: [luna] }),
      tuesday
    )
    expect(exportNotesMarkdown(db, book())).toBe(
      [
        '# O Último Dragão — Notas',
        '## 1 de dezembro de 2026',
        'E se a Mira sempre soube da carta?\\\nPensar no cap. 3.',
        '*Ligada a: Capítulo 2 · Luna*',
        '## 30 de novembro de 2026',
        'Pesquisar astronomia medieval.'
      ].join('\n\n') + '\n'
    )
  })
})
