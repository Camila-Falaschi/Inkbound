import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Book, BookInfo } from '../../shared/book'
import { compareCharacters, type BookCharacter } from '../../shared/characters'
import { getBook } from '../repositories/book-repo'
import { createBookFile } from '../storage/book-file'
import { MIGRATIONS } from '../storage/migrations'
import { removeTempDir } from '../test-helpers'
import {
  addCharacter,
  asCharacterInput,
  listCharacters,
  restoreCharacter,
  saveCharacter,
  trashCharacter
} from './character-service'
import { StructureError } from './manuscript-service'
import { exportCharactersMarkdown } from './markdown-export'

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

const now = new Date('2026-11-23T10:00:00.000Z')

function luna(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Luna',
    role: 'Protagonista',
    summary: 'Também chamada de Lu pelo irmão.',
    main: true,
    fields: [
      { label: 'Idade', value: '24' },
      { label: 'Ocupação', value: 'Aprendiz de cartógrafa' }
    ],
    notes: 'Guarda todos os mapas que já desenhou.',
    ...overrides
  }
}

describe('personagens', () => {
  it('a migração 6 é a última (livros antigos ganham as tabelas ao abrir)', () => {
    expect(MIGRATIONS.at(-1)?.name).toBe('006_characters')
  })

  it('um personagem novo nasce sem nome, secundário, com Idade, Espécie e Ocupação', () => {
    const character = addCharacter(db, now)
    expect(character).toEqual({
      id: expect.any(String),
      name: '',
      role: '',
      summary: '',
      main: false,
      fields: [
        { label: 'Idade', value: '' },
        { label: 'Espécie', value: '' },
        { label: 'Ocupação', value: '' }
      ],
      notes: '',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    })
    expect(listCharacters(db)).toEqual([character])
  })

  it('salvar grava a ficha inteira e devolve como ficou', () => {
    const { id } = addCharacter(db, now)
    const later = new Date('2026-11-23T11:00:00.000Z')
    const saved = saveCharacter(db, id, luna(), later)
    expect(saved).toEqual({ id, ...luna(), createdAt: now.toISOString(), updatedAt: later.toISOString() })
    expect(listCharacters(db)).toEqual([saved])
  })

  it('confere o que chega: pontas sem espaços, uma linha só, campos vazios saem', () => {
    expect(
      asCharacterInput({
        name: '  Luna ',
        role: 'Prota\ngonista',
        summary: 3,
        main: 'sim',
        fields: [
          { label: ' Idade ', value: ' 24\nanos ' },
          { label: '', value: '' },
          { label: '', value: 'sem nome de campo' },
          'qualquer coisa'
        ],
        notes: '  Primeira linha.\n\nSegunda.  \n'
      })
    ).toEqual({
      name: 'Luna',
      role: 'Prota gonista',
      summary: '',
      main: false,
      fields: [
        { label: 'Idade', value: '24 anos' },
        { label: '', value: 'sem nome de campo' }
      ],
      notes: '  Primeira linha.\n\nSegunda.'
    })
  })

  it('recusa textos absurdos e personagem que não existe', () => {
    const { id } = addCharacter(db, now)
    expect(() => saveCharacter(db, id, luna({ name: 'a'.repeat(301) }))).toThrow(StructureError)
    expect(() => saveCharacter(db, id, luna({ fields: Array.from({ length: 61 }, () => ({ label: 'x', value: '' })) }))).toThrow(
      StructureError
    )
    expect(() => saveCharacter(db, 'nao-existe', luna())).toThrow(StructureError)
  })

  it('excluir tira da lista; o Desfazer (com a mesma data) devolve, com as informações', () => {
    const { id } = addCharacter(db, now)
    saveCharacter(db, id, luna())
    const deletedAt = trashCharacter(db, id, now)
    expect(listCharacters(db)).toEqual([])
    expect(() => saveCharacter(db, id, luna())).toThrow(StructureError)
    expect(() => restoreCharacter(db, id, 'outra-data')).toThrow(StructureError)
    restoreCharacter(db, id, deletedAt)
    expect(listCharacters(db).map((character) => [character.name, character.fields.length])).toEqual([['Luna', 2]])
  })
})

describe('ordem da lista', () => {
  function character(name: string, main: boolean, createdAt = now.toISOString()): BookCharacter {
    return { id: name, name, role: '', summary: '', main, fields: [], notes: '', createdAt, updatedAt: createdAt }
  }

  it('principais primeiro; por nome sem maiúsculas nem acentos; sem nome no fim', () => {
    const list = [
      character('', true),
      character('mira', false),
      character('Élias', true),
      character('Kael', false),
      character('Luna', true)
    ].sort(compareCharacters)
    expect(list.map((item) => item.name)).toEqual(['Élias', 'Luna', '', 'Kael', 'mira'])
  })
})

describe('personagens no Markdown do backup', () => {
  function book(): Book {
    const found = getBook(db)
    if (!found) throw new Error('livro sem informações')
    return found
  }

  it('sem personagens, não há arquivo', () => {
    expect(exportCharactersMarkdown(db, book())).toBeNull()
  })

  it('cada personagem com papel, grupo, linha, informações preenchidas e notas', () => {
    const kael = addCharacter(db, now)
    saveCharacter(db, kael.id, { name: 'Kael', role: '', summary: '', main: false, fields: [{ label: 'Idade', value: '' }], notes: '' })
    const first = addCharacter(db, now)
    saveCharacter(db, first.id, luna({ notes: 'Guarda os mapas.\nTodos.\n\n- Não chora na frente dos outros.' }))

    expect(exportCharactersMarkdown(db, book())).toBe(
      [
        '# O Último Dragão — Personagens',
        '## Luna',
        '*Protagonista · principal*',
        'Também chamada de Lu pelo irmão.',
        '- **Idade:** 24\n- **Ocupação:** Aprendiz de cartógrafa',
        'Guarda os mapas.\\\nTodos.',
        '\\- Não chora na frente dos outros.',
        '## Kael',
        '*secundário*'
      ].join('\n\n') + '\n'
    )
  })
})
