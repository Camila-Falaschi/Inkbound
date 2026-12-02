import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Book, BookInfo } from '../../shared/book'
import { getBook } from '../repositories/book-repo'
import { createBookFile } from '../storage/book-file'
import { MIGRATIONS } from '../storage/migrations'
import { removeTempDir } from '../test-helpers'
import { addCharacter, restoreCharacter, saveCharacter, trashCharacter } from './character-service'
import { addChapter, restoreItem, StructureError, trashItem } from './manuscript-service'
import { exportTimelineMarkdown } from './markdown-export'
import { addPlace, restorePlace, savePlace, trashPlace } from './place-service'
import {
  addEvent,
  asEventInput,
  getStoryStart,
  listTimeline,
  reorderEvents,
  restoreEvent,
  saveEvent,
  setStoryStart,
  setYearWord,
  trashEvent
} from './timeline-service'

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

const now = new Date('2026-11-30T10:00:00.000Z')

function event(title: string, year: number, extra: Record<string, unknown> = {}) {
  const { id } = addEvent(db, year, now)
  return saveEvent(db, id, { title, year, when: '', notes: '', ...extra }, now)
}

const titles = () => listTimeline(db).map((item) => `${item.year}:${item.title}`)

describe('linha do tempo', () => {
  it('as migrações 9, 10, 11 e 13 existem (livros antigos ganham as tabelas ao abrir)', () => {
    expect(
      MIGRATIONS.filter((migration) => [9, 10, 11, 13].includes(migration.version)).map((migration) => migration.name)
    ).toEqual(['009_timeline', '010_timeline_start', '011_event_links', '013_event_places'])
  })

  it('um evento novo nasce sem título, no ano pedido; sem ano, no do último evento (ou 0)', () => {
    const first = addEvent(db, undefined, now)
    expect(first).toEqual({
      id: expect.any(String),
      title: '',
      year: 0,
      when: '',
      notes: '',
      position: 0,
      characterIds: [],
      chapterIds: [],
      placeIds: [],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    })
    expect(addEvent(db, 22, now).year).toBe(22)
    expect(addEvent(db, undefined, now).year).toBe(22)
    expect(addEvent(db, 1.5, now).year).toBe(22) // ano quebrado não vale: vai para o último
  })

  it('em ordem de ano (negativos primeiro); no mesmo ano, na ordem em que foram criados', () => {
    event('Luna conhece Kael', 21)
    event('A Grande Guerra', 0)
    event('Fundação de Arken', 7)
    event('Os primeiros reis', -300)
    event('A carta chega', 21)
    expect(titles()).toEqual([
      '-300:Os primeiros reis',
      '0:A Grande Guerra',
      '7:Fundação de Arken',
      '21:Luna conhece Kael',
      '21:A carta chega'
    ])
  })

  it('mudar o ano leva o evento para o fim do ano novo; o mesmo ano mantém o lugar', () => {
    const war = event('A Grande Guerra', 0)
    event('A carta chega', 21)
    event('Luna conhece Kael', 21)
    saveEvent(db, war.id, { title: 'A Grande Guerra', year: 21, when: 'inverno', notes: '' })
    expect(titles()).toEqual(['21:A carta chega', '21:Luna conhece Kael', '21:A Grande Guerra'])
    saveEvent(db, war.id, { title: 'A Guerra', year: 21, when: 'inverno', notes: '' })
    expect(titles().at(-1)).toBe('21:A Guerra')
  })

  it('confere o que chega: linhas sem quebras, ano inteiro', () => {
    expect(asEventInput({ title: ' Luna\nconhece Kael ', year: -3, when: 7, notes: '  Só em flashback.  ' })).toEqual({
      title: 'Luna conhece Kael',
      year: -3,
      when: '',
      notes: '  Só em flashback.',
      characterIds: [],
      chapterIds: [],
      placeIds: []
    })
    expect(
      asEventInput({ title: 'x', year: 1, when: '', notes: '', characterIds: ['a', 'a', 3, '', 'b'], chapterIds: 'c' })
    ).toMatchObject({ characterIds: ['a', 'b'], chapterIds: [] })
    expect(() => asEventInput({ title: 'x', year: '21', when: '', notes: '' })).toThrow(StructureError)
    expect(() => asEventInput({ title: 'x', year: 2.5, when: '', notes: '' })).toThrow(StructureError)
  })

  it('excluir tira da linha; o Desfazer (com a mesma data) devolve', () => {
    const war = event('A Grande Guerra', 0)
    const deletedAt = trashEvent(db, war.id, now)
    expect(listTimeline(db)).toEqual([])
    expect(() => saveEvent(db, war.id, { title: 'x', year: 0, when: '', notes: '' })).toThrow(StructureError)
    expect(() => restoreEvent(db, war.id, 'outra-data')).toThrow(StructureError)
    restoreEvent(db, war.id, deletedAt)
    expect(titles()).toEqual(['0:A Grande Guerra'])
  })
})

describe('arrastar e o marco', () => {
  it('arrastar muda a ordem dentro do ano', () => {
    const meet = event('Luna conhece Kael', 21)
    const letter = event('A carta chega', 21)
    const war = event('A Grande Guerra', 0)
    reorderEvents(db, 21, [letter.id, meet.id])
    expect(titles()).toEqual(['0:A Grande Guerra', '21:A carta chega', '21:Luna conhece Kael'])
    // Mudar de ano depois continua indo para o fim do ano novo.
    saveEvent(db, war.id, { title: 'A Grande Guerra', year: 21, when: '', notes: '' })
    expect(titles().at(-1)).toBe('21:A Grande Guerra')
  })

  it('recusa uma ordem que não tem exatamente os eventos daquele ano', () => {
    const meet = event('Luna conhece Kael', 21)
    const letter = event('A carta chega', 21)
    const war = event('A Grande Guerra', 0)
    expect(() => reorderEvents(db, 21, [meet.id])).toThrow(StructureError)
    expect(() => reorderEvents(db, 21, [meet.id, letter.id, war.id])).toThrow(StructureError)
    expect(() => reorderEvents(db, 21, [meet.id, meet.id])).toThrow(StructureError)
    expect(() => reorderEvents(db, '21', [letter.id, meet.id])).toThrow(StructureError)
  })

  it('o marco começa vazio, vai para um ano e sai', () => {
    expect(getStoryStart(db)).toBeNull()
    expect(setStoryStart(db, 22)).toBe(22)
    expect(setStoryStart(db, -5)).toBe(-5)
    expect(setStoryStart(db, null)).toBeNull()
    expect(() => setStoryStart(db, 2.5)).toThrow(StructureError)
    expect(() => setStoryStart(db, '22')).toThrow(StructureError)
  })
})

describe('personagens e capítulos ligados', () => {
  function person(name: string): string {
    const { id } = addCharacter(db, now)
    saveCharacter(db, id, { name, role: '', summary: '', aliases: [], main: false, fields: [], notes: '' })
    return id
  }
  const links = (id: string) => {
    const found = listTimeline(db).find((item) => item.id === id)
    return [found?.characterIds, found?.chapterIds]
  }

  it('guarda as ligações na ordem do painel; ids que não existem saem', () => {
    const luna = person('Luna')
    const kael = person('Kael')
    const chapter = addChapter(db, null)
    const meet = event('Luna conhece Kael', 21, {
      characterIds: [kael, luna, 'nao-existe'],
      chapterIds: [chapter.chapterId, chapter.sceneId] // uma cena não é capítulo
    })
    expect(links(meet.id)).toEqual([[kael, luna], [chapter.chapterId]])
  })

  it('quem vai para a lixeira some do evento e volta com o Desfazer, mesmo se o evento for salvo no meio', () => {
    const luna = person('Luna')
    const kael = person('Kael')
    const chapter = addChapter(db, null)
    const meet = event('Luna conhece Kael', 21, { characterIds: [luna, kael], chapterIds: [chapter.chapterId] })
    const kaelGone = trashCharacter(db, kael, now)
    const chapterGone = trashItem(db, chapter.chapterId, now)
    expect(links(meet.id)).toEqual([[luna], []])
    // O painel salva o evento sem ver o Kael e o capítulo (estão na lixeira).
    saveEvent(db, meet.id, { title: 'Encontro', year: 21, when: '', notes: '', characterIds: [luna], chapterIds: [] })
    restoreCharacter(db, kael, kaelGone)
    restoreItem(db, chapter.chapterId, chapterGone)
    expect(links(meet.id)).toEqual([[luna, kael], [chapter.chapterId]])
  })
})

describe('lugares ligados', () => {
  function where(name: string): string {
    const { id } = addPlace(db, now)
    savePlace(db, id, { name, kind: '', fields: [], notes: '' }, now)
    return id
  }
  const placesOf = (id: string) => listTimeline(db).find((item) => item.id === id)?.placeIds

  it('guarda os lugares na ordem do painel; ids que não existem saem', () => {
    const arken = where('Arken')
    const bosque = where('Bosque')
    const meet = event('Luna conhece Kael', 21, { placeIds: [bosque, 'nao-existe', arken] })
    expect(placesOf(meet.id)).toEqual([bosque, arken])
  })

  it('o lugar que vai para a lixeira some do evento e volta com o Desfazer, mesmo se o evento for salvo no meio', () => {
    const arken = where('Arken')
    const bosque = where('Bosque')
    const meet = event('Luna conhece Kael', 21, { placeIds: [arken, bosque] })
    const gone = trashPlace(db, arken, now)
    expect(placesOf(meet.id)).toEqual([bosque])
    saveEvent(db, meet.id, { title: 'Encontro', year: 21, when: '', notes: '', placeIds: [bosque] })
    restorePlace(db, arken, gone)
    expect(placesOf(meet.id)).toEqual([arken, bosque])
  })
})

describe('linha do tempo no Markdown do backup', () => {
  function book(): Book {
    const found = getBook(db)
    if (!found) throw new Error('livro sem informações')
    return found
  }

  it('sem eventos, não há arquivo', () => {
    expect(exportTimelineMarkdown(db, book())).toBeNull()
  })

  it('cada evento com o ano, o título, a data mais precisa e as notas', () => {
    event('Luna conhece Kael', 21, { when: 'fim do outono', notes: 'Só em flashback.\nNo mercado do rio.' })
    event('', -300)
    expect(exportTimelineMarkdown(db, book())).toBe(
      [
        '# O Último Dragão — Linha do tempo',
        '## Ano -300 · Sem título',
        '## Ano 21 · Luna conhece Kael',
        '*fim do outono*',
        'Só em flashback.\\\nNo mercado do rio.'
      ].join('\n\n') + '\n'
    )
  })

  it('as ligações numa linha: personagens, lugares e capítulos', () => {
    const { id: luna } = addCharacter(db, now)
    saveCharacter(db, luna, { name: 'Luna', role: '', summary: '', aliases: [], main: true, fields: [], notes: '' })
    addChapter(db, null)
    const second = addChapter(db, null)
    event('Luna conhece Kael', 21, { characterIds: [luna], chapterIds: [second.chapterId] })
    expect(exportTimelineMarkdown(db, book())).toContain('## Ano 21 · Luna conhece Kael\n\nPersonagens: Luna · Capítulo 2\n')
    const { id: arken } = addPlace(db, now)
    savePlace(db, arken, { name: 'Arken', kind: '', fields: [], notes: '' }, now)
    event('A carta chega', 22, { characterIds: [luna], placeIds: [arken], chapterIds: [second.chapterId] })
    expect(exportTimelineMarkdown(db, book())).toContain(
      '## Ano 22 · A carta chega\n\nPersonagens: Luna · Lugares: Arken · Capítulo 2\n'
    )
  })

  it('o marco entra antes dos eventos do ano dele, ou no fim', () => {
    event('Os primeiros reis', -300)
    event('A carta chega', 22)
    setStoryStart(db, 22)
    expect(exportTimelineMarkdown(db, book())).toBe(
      [
        '# O Último Dragão — Linha do tempo',
        '## Ano -300 · Os primeiros reis',
        '## Ano 22 · A história começa',
        '## Ano 22 · A carta chega'
      ].join('\n\n') + '\n'
    )
    setStoryStart(db, 40)
    expect(exportTimelineMarkdown(db, book())?.trimEnd().endsWith('## Ano 40 · A história começa')).toBe(true)
  })
})

describe('a palavra do ano (D5)', () => {
  function book(): Book {
    const found = getBook(db)
    if (!found) throw new Error('livro sem informações')
    return found
  }

  it('vazia = "Ano"; outra palavra vale no Markdown, uma linha, curta', () => {
    event('A Grande Guerra', 0)
    setStoryStart(db, 0)
    expect(exportTimelineMarkdown(db, book())).toContain('## Ano 0 · A história começa')
    expect(setYearWord(db, '  Era \n')).toBe('Era')
    expect(exportTimelineMarkdown(db, book())).toContain('## Era 0 · A história começa\n\n## Era 0 · A Grande Guerra')
    expect(() => setYearWord(db, 'x'.repeat(31))).toThrow(StructureError)
    expect(setYearWord(db, '')).toBe('')
    expect(exportTimelineMarkdown(db, book())).toContain('## Ano 0 · A Grande Guerra')
  })
})
