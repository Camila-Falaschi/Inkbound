import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Book, BookInfo } from '../../shared/book'
import { compareNotes } from '../../shared/notes'
import { getBook } from '../repositories/book-repo'
import { createBookFile } from '../storage/book-file'
import { MIGRATIONS } from '../storage/migrations'
import { removeTempDir } from '../test-helpers'
import { StructureError } from './manuscript-service'
import { exportNotesMarkdown } from './markdown-export'
import { addNote, listNotes, restoreNote, saveNote, trashNote } from './note-service'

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

describe('notas', () => {
  it('a migração 14 existe (livros antigos ganham a tabela ao abrir)', () => {
    expect(MIGRATIONS.find((migration) => migration.version === 14)?.name).toBe('014_notes')
  })

  it('uma nota nova nasce vazia; salvar grava o texto sem os espaços do fim', () => {
    const note = addNote(db, monday)
    expect(note).toEqual({ id: note.id, body: '', createdAt: monday.toISOString(), updatedAt: monday.toISOString() })
    const saved = saveNote(db, note.id, '  Talvez a cidade caia antes do capítulo 10.\n\n', tuesday)
    expect(saved).toMatchObject({ body: '  Talvez a cidade caia antes do capítulo 10.', updatedAt: tuesday.toISOString() })
    expect(listNotes(db)).toEqual([saved])
  })

  it('as mais novas primeiro, pela criação (editar não muda o lugar)', () => {
    const old = addNote(db, monday)
    const recent = addNote(db, tuesday)
    saveNote(db, old.id, 'editada agora', new Date('2026-12-02T10:00:00.000Z'))
    expect(listNotes(db).map((note) => note.id)).toEqual([recent.id, old.id])
    expect([...listNotes(db)].reverse().sort(compareNotes).map((note) => note.id)).toEqual([recent.id, old.id])
  })

  it('excluir vai para a lixeira e o Desfazer traz de volta (só com a data certa)', () => {
    const { id } = addNote(db, monday)
    const deletedAt = trashNote(db, id, tuesday)
    expect(listNotes(db)).toEqual([])
    expect(() => saveNote(db, id, 'x', tuesday)).toThrow(StructureError)
    expect(() => restoreNote(db, id, 'outra data', tuesday)).toThrow(StructureError)
    restoreNote(db, id, deletedAt, tuesday)
    expect(listNotes(db).map((note) => note.id)).toEqual([id])
  })

  it('texto comprido demais é recusado', () => {
    const { id } = addNote(db, monday)
    expect(() => saveNote(db, id, 'x'.repeat(20_001), tuesday)).toThrow(StructureError)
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

  it('as mais novas primeiro, cada uma com o dia em que foi criada', () => {
    saveNote(db, addNote(db, monday).id, 'Pesquisar astronomia medieval.', monday)
    saveNote(db, addNote(db, tuesday).id, 'E se a Mira sempre soube da carta?\nPensar no cap. 3.', tuesday)
    expect(exportNotesMarkdown(db, book())).toBe(
      [
        '# O Último Dragão — Notas',
        '## 1 de dezembro de 2026',
        'E se a Mira sempre soube da carta?\\\nPensar no cap. 3.',
        '## 30 de novembro de 2026',
        'Pesquisar astronomia medieval.'
      ].join('\n\n') + '\n'
    )
  })
})
