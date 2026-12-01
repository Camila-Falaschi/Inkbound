import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Book, BookInfo } from '../../shared/book'
import { comparePlaces, placeName } from '../../shared/places'
import { getBook } from '../repositories/book-repo'
import { createBookFile } from '../storage/book-file'
import { MIGRATIONS } from '../storage/migrations'
import { removeTempDir } from '../test-helpers'
import { StructureError } from './manuscript-service'
import { exportPlacesMarkdown } from './markdown-export'
import { addPlace, asPlaceInput, listPlaces, restorePlace, savePlace, trashPlace } from './place-service'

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

const now = new Date('2026-12-01T10:00:00.000Z')
const later = new Date('2026-12-01T10:05:00.000Z')

function arken(overrides: Record<string, unknown> = {}) {
  return { name: 'Arken', kind: 'Cidade portuária', fields: [{ label: 'Clima', value: 'frio' }], notes: '', ...overrides }
}

describe('lugares', () => {
  it('a migração 12 existe (livros antigos ganham as tabelas ao abrir)', () => {
    expect(MIGRATIONS.find((migration) => migration.version === 12)?.name).toBe('012_places')
  })

  it('um lugar novo nasce sem nome, sem tipo e sem informações', () => {
    const place = addPlace(db, now)
    expect(place).toEqual({
      id: place.id,
      name: '',
      kind: '',
      fields: [],
      notes: '',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    })
    expect(placeName(place)).toBe('Sem nome')
  })

  it('salvar grava a ficha inteira, e a lista devolve como ficou', () => {
    const { id } = addPlace(db, now)
    const saved = savePlace(db, id, arken({ notes: 'Porto ao norte.\n' }), later)
    expect(saved).toMatchObject({ name: 'Arken', kind: 'Cidade portuária', notes: 'Porto ao norte.', updatedAt: later.toISOString() })
    expect(listPlaces(db)).toEqual([saved])
    // Mandar de novo com menos informações troca a lista toda.
    expect(savePlace(db, id, arken({ fields: [] }), later).fields).toEqual([])
  })

  it('a ficha mandada é conferida: linhas sem espaços nas pontas, informação vazia sai', () => {
    expect(
      asPlaceInput({
        name: '  Arken ',
        kind: ' Cidade ',
        fields: [{ label: ' Clima ', value: ' frio ' }, { label: '', value: '  ' }, { label: 'Rei', value: '' }],
        notes: '  Linha um.\n\n'
      })
    ).toEqual({
      name: 'Arken',
      kind: 'Cidade',
      fields: [{ label: 'Clima', value: 'frio' }, { label: 'Rei', value: '' }],
      notes: '  Linha um.'
    })
    // Quebra de linha num campo de uma linha vira espaço; texto comprido demais é recusado.
    expect(asPlaceInput({ name: 'Arken\nVelha' }).name).toBe('Arken Velha')
    expect(() => asPlaceInput({ kind: 'x'.repeat(301) })).toThrow(StructureError)
  })

  it('excluir vai para a lixeira e o Desfazer traz de volta (só com a data certa)', () => {
    const { id } = addPlace(db, now)
    savePlace(db, id, arken(), now)
    const deletedAt = trashPlace(db, id, later)
    expect(listPlaces(db)).toEqual([])
    expect(() => savePlace(db, id, arken(), later)).toThrow(StructureError)
    expect(() => restorePlace(db, id, 'outra data', later)).toThrow(StructureError)
    restorePlace(db, id, deletedAt, later)
    expect(listPlaces(db).map((place) => place.name)).toEqual(['Arken'])
  })

  it('a ordem da lista: por nome, sem diferenciar acentos; os sem nome no fim', () => {
    const names = ['Ödor', '', 'arken', 'Bosque']
    for (const name of names) savePlace(db, addPlace(db, now).id, arken({ name }), now)
    expect(listPlaces(db).sort(comparePlaces).map(placeName)).toEqual(['arken', 'Bosque', 'Ödor', 'Sem nome'])
  })
})

describe('lugares em Markdown', () => {
  function book(): Book {
    const found = getBook(db)
    if (!found) throw new Error('sem livro')
    return found
  }

  it('sem lugares, não há arquivo', () => {
    expect(exportPlacesMarkdown(db, book())).toBeNull()
  })

  it('cada lugar com o tipo, as informações preenchidas e as notas', () => {
    savePlace(db, addPlace(db, now).id, arken({ notes: 'Porto ao norte.\n\nCheira a sal.' }), now)
    savePlace(db, addPlace(db, now).id, { name: 'Bosque', kind: '', fields: [{ label: 'Clima', value: '' }], notes: '' }, now)
    expect(exportPlacesMarkdown(db, book())).toBe(
      [
        '# O Último Dragão — Lugares',
        '## Arken',
        '*Cidade portuária*',
        '- **Clima:** frio',
        'Porto ao norte.',
        'Cheira a sal.',
        '## Bosque'
      ].join('\n\n') + '\n'
    )
  })
})
