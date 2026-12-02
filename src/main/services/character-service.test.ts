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
  portraitFromDataUrl,
  setPortrait,
  asCharacterInput,
  listCharacters,
  relateCharacters,
  restoreCharacter,
  saveCharacter,
  trashCharacter,
  unrelateCharacters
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
    aliases: ['Lu', 'a cartógrafa'],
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
  it('as migrações 6, 7 e 8 existem (livros antigos ganham as tabelas ao abrir)', () => {
    expect(MIGRATIONS.filter((migration) => [6, 7, 8].includes(migration.version)).map((migration) => migration.name)).toEqual([
      '006_characters',
      '007_character_relations',
      '008_character_aliases'
    ])
  })

  it('um personagem novo nasce sem nome, secundário, com Idade, Espécie e Ocupação', () => {
    const character = addCharacter(db, now)
    expect(character).toEqual({
      id: expect.any(String),
      name: '',
      role: '',
      summary: '',
      aliases: [],
      main: false,
      fields: [
        { label: 'Idade', value: '' },
        { label: 'Espécie', value: '' },
        { label: 'Ocupação', value: '' }
      ],
      notes: '',
      relations: [],
      portrait: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    })
    expect(listCharacters(db)).toEqual([character])
  })

  it('salvar grava a ficha inteira e devolve como ficou', () => {
    const { id } = addCharacter(db, now)
    const later = new Date('2026-11-23T11:00:00.000Z')
    const saved = saveCharacter(db, id, luna(), later)
    expect(saved).toEqual({ id, ...luna(), relations: [], portrait: null, createdAt: now.toISOString(), updatedAt: later.toISOString() })
    expect(listCharacters(db)).toEqual([saved])
  })

  it('confere o que chega: pontas sem espaços, uma linha só, campos vazios saem', () => {
    expect(
      asCharacterInput({
        name: '  Luna ',
        role: 'Prota\ngonista',
        summary: 3,
        aliases: [' Lu ', 'Lu', '', 'a\ncartógrafa', 7],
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
      aliases: ['Lu', 'a cartógrafa'],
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

describe('relações', () => {
  function named(name: string): string {
    const { id } = addCharacter(db, now)
    saveCharacter(db, id, luna({ name }))
    return id
  }
  const relationsOf = (id: string) =>
    listCharacters(db)
      .find((character) => character.id === id)
      ?.relations.map((relation) => [relation.otherId, relation.label])

  it('aparece nas duas fichas, cada uma com o seu nome', () => {
    const luna = named('Luna')
    const kael = named('Kael')
    const mira = named('Mira')
    relateCharacters(db, { fromId: luna, toId: kael, label: ' irmão ', backLabel: 'irmã' })
    relateCharacters(db, { fromId: mira, toId: luna, label: 'amiga', backLabel: '' })
    expect(relationsOf(luna)).toEqual([
      [kael, 'irmão'],
      [mira, '']
    ])
    expect(relationsOf(kael)).toEqual([[luna, 'irmã']])
    expect(relationsOf(mira)).toEqual([[luna, 'amiga']])
  })

  it('recusa relação consigo mesmo e com quem não existe', () => {
    const luna = named('Luna')
    expect(() => relateCharacters(db, { fromId: luna, toId: luna, label: '', backLabel: '' })).toThrow(StructureError)
    expect(() => relateCharacters(db, { fromId: luna, toId: 'nao-existe', label: '', backLabel: '' })).toThrow(
      StructureError
    )
  })

  it('com um dos dois na lixeira, some das fichas; volta com ele', () => {
    const luna = named('Luna')
    const kael = named('Kael')
    relateCharacters(db, { fromId: luna, toId: kael, label: 'irmão', backLabel: 'irmã' })
    const deletedAt = trashCharacter(db, kael, now)
    expect(relationsOf(luna)).toEqual([])
    restoreCharacter(db, kael, deletedAt)
    expect(relationsOf(luna)).toEqual([[kael, 'irmão']])
  })

  it('tirar devolve como estava, e criar de novo é o Desfazer', () => {
    const luna = named('Luna')
    const kael = named('Kael')
    relateCharacters(db, { fromId: luna, toId: kael, label: 'irmão', backLabel: 'irmã' })
    const [relation] = listCharacters(db).find((character) => character.id === kael)?.relations ?? []
    const removed = unrelateCharacters(db, relation?.id ?? '')
    expect(removed).toEqual({ fromId: luna, toId: kael, label: 'irmão', backLabel: 'irmã' })
    expect(relationsOf(luna)).toEqual([])
    expect(() => unrelateCharacters(db, relation?.id ?? '')).toThrow(StructureError)
    relateCharacters(db, removed)
    expect(relationsOf(kael)).toEqual([[luna, 'irmã']])
  })
})

describe('ordem da lista', () => {
  function character(name: string, main: boolean, createdAt = now.toISOString()): BookCharacter {
    return {
      id: name,
      name,
      role: '',
      summary: '',
      aliases: [],
      main,
      fields: [],
      notes: '',
      relations: [],
      portrait: null,
      createdAt,
      updatedAt: createdAt
    }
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
    relateCharacters(db, { fromId: first.id, toId: kael.id, label: 'irmão', backLabel: '' })

    expect(exportCharactersMarkdown(db, book())).toBe(
      [
        '# O Último Dragão — Personagens',
        '## Luna',
        '*Protagonista · principal*',
        'Também chamada de Lu pelo irmão.',
        '*Também chamado de: Lu, a cartógrafa*',
        '- **Idade:** 24\n- **Ocupação:** Aprendiz de cartógrafa',
        '**Relações:** Kael (irmão)',
        'Guarda os mapas.\\\nTodos.',
        '\\- Não chora na frente dos outros.',
        '## Kael',
        '*secundário*',
        '**Relações:** Luna'
      ].join('\n\n') + '\n'
    )
  })
})

describe('imagem no retrato (D7)', () => {
  const png = { type: 'image/png', data: new Uint8Array([137, 80, 78, 71, 1, 2, 3]) }

  it('guarda dentro do livro, lê de volta como data URL e tira', () => {
    const { id } = addCharacter(db, now)
    expect(listCharacters(db)[0]?.portrait).toBeNull()
    const withImage = setPortrait(db, id, png, now)
    expect(withImage.portrait).toBe(`data:image/png;base64,${Buffer.from(png.data).toString('base64')}`)
    expect(listCharacters(db)[0]?.portrait).toBe(withImage.portrait)
    // Salvar a ficha não mexe no retrato.
    saveCharacter(db, id, luna(), now)
    expect(listCharacters(db)[0]?.portrait).toBe(withImage.portrait)
    expect(setPortrait(db, id, null, now).portrait).toBeNull()
  })

  it('o Desfazer devolve a imagem pelo data URL; o que não é imagem é recusado', () => {
    const { id } = addCharacter(db, now)
    const url = setPortrait(db, id, png, now).portrait
    setPortrait(db, id, null, now)
    expect(setPortrait(db, id, portraitFromDataUrl(url), now).portrait).toBe(url)
    expect(portraitFromDataUrl(null)).toBeNull()
    expect(() => portraitFromDataUrl('data:text/html;base64,PGgxPg==')).toThrow(StructureError)
    expect(() => setPortrait(db, id, { type: 'image/gif', data: png.data }, now)).toThrow(StructureError)
    expect(() => setPortrait(db, 'nao-existe', png, now)).toThrow(StructureError)
  })
})
