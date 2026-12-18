import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import { getBook } from '../repositories/book-repo'
import { getIllustrationImage } from '../repositories/illustration-repo'
import { createBookFile } from '../storage/book-file'
import { MIGRATIONS } from '../storage/migrations'
import { removeTempDir } from '../test-helpers'
import {
  addIllustration,
  asIllustrationInput,
  illustrationImage,
  listIllustrations,
  reorderIllustrations,
  restoreIllustration,
  saveIllustration,
  trashIllustration,
  type PreparedImage
} from './illustration-service'
import { addChapter, addPart, addScene, StructureError } from './manuscript-service'
import { exportBookMarkdown } from './markdown-export'
import { listTrashedRecords, restoreRecord } from './record-trash-service'

const info: BookInfo = {
  title: 'O Último Dragão',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}
const languages = info.languages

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

// Uma imagem "já reduzida" (os bytes não importam aqui: a redução é do Electron).
const prepared: PreparedImage = {
  image: { data: new Uint8Array([1, 2, 3, 4]), type: 'image/jpeg', width: 2400, height: 1600 },
  thumb: new Uint8Array([9, 9])
}

function input(changes: Record<string, unknown> = {}) {
  return { name: 'Mapa de Arken', display: 'full', afterId: null, captions: { 'pt-BR': '', 'en-US': '' }, ...changes }
}

describe('ilustrações', () => {
  it('a migração 18 existe', () => {
    expect(MIGRATIONS.find((migration) => migration.version === 18)?.name).toBe('018_illustrations')
  })

  it('uma nova nasce no começo do livro, centralizada, com a miniatura pronta para a tela', () => {
    const added = addIllustration(db, prepared, ' mapa ', now)
    expect(added).toMatchObject({ name: 'mapa', display: 'centered', afterId: null, position: 0, width: 2400, height: 1600, captions: {} })
    expect(added.thumb).toBe('data:image/jpeg;base64,CQk=')
    expect(getIllustrationImage(db, added.id)).toEqual({ data: prepared.image.data, type: 'image/jpeg' })
    expect(() => addIllustration(db, { ...prepared, image: { ...prepared.image, type: 'image/gif' } }, 'x', now)).toThrow(StructureError)
  })

  it('salvar grava o nome, o jeito, as legendas de cada idioma e o lugar (mudando de lugar, vai para o fim)', () => {
    const chapter = addChapter(db, null)
    const first = addIllustration(db, prepared, 'a', now)
    const second = addIllustration(db, prepared, 'b', now)
    const there = addIllustration(db, prepared, 'c', now)
    saveIllustration(db, there.id, input({ afterId: chapter.chapterId }), languages, now)
    saveIllustration(db, first.id, input({ afterId: chapter.chapterId, captions: { 'pt-BR': 'Naquela noite', 'en-US': 'That night' } }), languages, now)
    const byName = Object.fromEntries(listIllustrations(db).map((item) => [item.name, item]))
    expect(byName['Mapa de Arken']).toBeDefined()
    const placed = listIllustrations(db).filter((item) => item.afterId === chapter.chapterId)
    expect(placed.map((item) => item.id)).toEqual([there.id, first.id])
    expect(placed[1]?.captions).toEqual({ 'pt-BR': 'Naquela noite', 'en-US': 'That night' })
    expect(listIllustrations(db).find((item) => item.id === second.id)?.afterId).toBeNull()
    // Uma cena também vale; uma parte, não.
    saveIllustration(db, second.id, input({ afterId: chapter.sceneId }), languages, now)
    const part = addPart(db)
    expect(() => saveIllustration(db, second.id, input({ afterId: part }), languages, now)).toThrow(StructureError)
  })

  it('confere o que chega: jeito conhecido, legenda só dos idiomas do livro', () => {
    expect(asIllustrationInput(input({ captions: { 'pt-BR': ' Lanternas\n', de: 'x' } }), ['pt-BR'])).toEqual({
      name: 'Mapa de Arken',
      display: 'full',
      afterId: null,
      captions: { 'pt-BR': 'Lanternas' }
    })
    expect(() => asIllustrationInput(input({ display: 'gigante' }), languages)).toThrow(StructureError)
  })

  it('reordenar no mesmo lugar; a lista tem que ser exatamente as dele', () => {
    const a = addIllustration(db, prepared, 'a', now)
    const b = addIllustration(db, prepared, 'b', now)
    expect(reorderIllustrations(db, null, [b.id, a.id], now).map((item) => item.name)).toEqual(['b', 'a'])
    expect(() => reorderIllustrations(db, null, [a.id], now)).toThrow(StructureError)
  })

  it('excluir vai para a lixeira (que mostra pelo nome) e volta pelo Desfazer ou pela Lixeira', () => {
    const map = addIllustration(db, prepared, 'Mapa', now)
    const deletedAt = trashIllustration(db, map.id, now)
    expect(listIllustrations(db)).toEqual([])
    expect(listTrashedRecords(db, 'pt-BR').map((item) => [item.kind, item.label])).toEqual([['illustration', 'Mapa']])
    restoreIllustration(db, map.id, deletedAt)
    const again = trashIllustration(db, map.id, new Date('2026-12-01T11:00:00.000Z'))
    restoreRecord(db, 'illustration', map.id, again)
    expect(listIllustrations(db).map((item) => item.name)).toEqual(['Mapa'])
  })

  it('a imagem inteira sai pronta para a tela; uma excluída, não', () => {
    const map = addIllustration(db, prepared, 'Mapa', now)
    expect(illustrationImage(db, map.id)).toBe('data:image/jpeg;base64,AQIDBA==')
    trashIllustration(db, map.id, now)
    expect(() => illustrationImage(db, map.id)).toThrow(StructureError)
  })

  it('no Markdown: no começo, depois da cena e depois do capítulo, com a legenda só "Com legenda"', () => {
    const chapter = addChapter(db, null)
    const scene2 = addScene(db, chapter.chapterId)
    const opening = addIllustration(db, prepared, 'Abertura', now)
    const lanterns = addIllustration(db, prepared, 'Lanternas', now)
    const map = addIllustration(db, prepared, '', now)
    saveIllustration(db, opening.id, input({ name: 'Abertura', display: 'centered', captions: { 'pt-BR': 'não aparece' } }), languages, now)
    const night = { 'pt-BR': 'Naquela\nnoite', 'en-US': 'That night' }
    saveIllustration(db, lanterns.id, input({ name: 'Lanternas', display: 'caption', afterId: scene2, captions: night }), languages, now)
    saveIllustration(db, map.id, input({ name: '', afterId: chapter.chapterId }), languages, now)

    const [pt, en] = exportBookMarkdown(db, { ...getBook(db)!, author: 'Camila' })
    expect(pt?.markdown).toBe(
      ['# O Último Dragão', '*Camila*', '\\[Ilustração: Abertura\\]', '## Capítulo 1', '### Cena 1', '### Cena 2', '\\[Ilustração: Lanternas\\]', '*Naquela noite*', '\\[Ilustração\\]'].join('\n\n') + '\n'
    )
    expect(en?.markdown).toContain('\\[Illustration: Lanternas\\]\n\n*That night*\n\n\\[Illustration\\]')
  })
})
