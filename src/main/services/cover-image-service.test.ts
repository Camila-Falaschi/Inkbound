import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import { getBook } from '../repositories/book-repo'
import { getCoverImage, type StoredCoverImage } from '../repositories/cover-image-repo'
import { createBookFile, openBookFile } from '../storage/book-file'
import { openDatabase } from '../storage/database'
import { migrate } from '../storage/migrate'
import { MIGRATIONS } from '../storage/migrations'
import { insertOldBook, removeTempDir } from '../test-helpers'
import {
  removeBookCoverImage,
  removeCoverImage,
  restoreCoverImage,
  setBookCoverImage,
  setCoverImage
} from './cover-image-service'
import { getBookOverview, listBooks } from './library-service'
import { StructureError } from './manuscript-service'

const info: BookInfo = {
  title: 'O Último Dragão',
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

const now = new Date('2026-12-21T10:00:00.000Z')
const later = new Date('2026-12-21T11:00:00.000Z')

// Uma imagem "já reduzida" (os bytes não importam aqui: a redução é do Electron).
function image(byte: number, type = 'image/jpeg'): StoredCoverImage {
  return {
    image: { data: new Uint8Array([byte, byte, byte]), type, width: 1600, height: 2400 },
    thumb: new Uint8Array([byte])
  }
}
const screen = (byte: number, type = 'image/jpeg') => `data:${type};base64,${Buffer.from([byte]).toString('base64')}`

describe('imagem de capa e de contracapa (ajuste 24)', () => {
  it('a migração 22 existe', () => {
    expect(MIGRATIONS.find((migration) => migration.version === 22)?.name).toBe('022_cover_image')
  })

  it('livro novo não tem imagem nenhuma (a contracapa não existe)', () => {
    expect(getCoverImage(db, 'front')).toBeNull()
    expect(getCoverImage(db, 'back')).toBeNull()
  })

  it('guarda a capa dentro do livro; a tela recebe a versão menor; conta como edição', () => {
    expect(setCoverImage(db, 'front', image(1), now)).toEqual({ front: screen(1) })
    expect(getCoverImage(db, 'front')).toEqual({ data: new Uint8Array([1, 1, 1]), type: 'image/jpeg' })
    expect(getBook(db)?.updatedAt).toBe(now.toISOString())

    // A contracapa vem depois, quando ela quiser; PNG continua PNG.
    expect(setCoverImage(db, 'back', image(2, 'image/png'), now)).toEqual({ front: screen(1), back: screen(2, 'image/png') })
  })

  it('subir outra imagem no mesmo lado troca a anterior', () => {
    setCoverImage(db, 'front', image(1), now)
    expect(setCoverImage(db, 'front', image(5), later)).toEqual({ front: screen(5) })
    expect(getCoverImage(db, 'front')?.data).toEqual(new Uint8Array([5, 5, 5]))
  })

  it('tirar e desfazer: a imagem volta igual', () => {
    setCoverImage(db, 'front', image(1), now)
    setCoverImage(db, 'back', image(2), now)

    const { removedAt, images } = removeCoverImage(db, 'back', later)
    expect(images).toEqual({ front: screen(1) })
    expect(getCoverImage(db, 'back')).toBeNull()
    expect(getBook(db)?.updatedAt).toBe(later.toISOString())

    expect(restoreCoverImage(db, 'back', removedAt, later)).toEqual({ front: screen(1), back: screen(2) })
    expect(getCoverImage(db, 'back')?.data).toEqual(new Uint8Array([2, 2, 2]))
    // Desfazer duas vezes não faz nada de estranho.
    expect(() => restoreCoverImage(db, 'back', removedAt, later)).toThrow(StructureError)
  })

  it('depois de subir outra imagem no lugar, o Desfazer antigo não traz a velha de volta', () => {
    setCoverImage(db, 'front', image(1), now)
    const { removedAt } = removeCoverImage(db, 'front', now)
    setCoverImage(db, 'front', image(7), later)
    expect(() => restoreCoverImage(db, 'front', removedAt, later)).toThrow(StructureError)
    expect(getCoverImage(db, 'front')?.data).toEqual(new Uint8Array([7, 7, 7]))
  })

  it('tirar o que não existe avisa, sem mudar nada', () => {
    expect(() => removeCoverImage(db, 'back', now)).toThrow('O livro não tem contracapa.')
    expect(() => removeCoverImage(db, 'front', now)).toThrow('O livro não tem imagem de capa.')
  })

  it('recusa tipo de imagem que não seja JPEG ou PNG, imagem vazia e lado desconhecido', () => {
    expect(() => setCoverImage(db, 'front', image(1, 'image/gif'), now)).toThrow(StructureError)
    const empty = image(1)
    empty.image.data = new Uint8Array()
    expect(() => setCoverImage(db, 'front', empty, now)).toThrow(StructureError)
    expect(getCoverImage(db, 'front')).toBeNull()

    // O banco também recusa (a última linha de defesa).
    expect(() =>
      db.exec("INSERT INTO cover_image (side, image, image_type, thumb, width, height, updated_at) VALUES ('spine', x'01', 'image/png', x'01', 1, 1, '')")
    ).toThrow(/CHECK/)
  })

  it('pelo nome da pasta: o lado que chega da tela é conferido', async () => {
    const libraryDir = join(dir, 'Livros')
    mkdirSync(join(libraryDir, 'O Último Dragão'), { recursive: true })
    createBookFile(join(libraryDir, 'O Último Dragão', 'livro.inkbound'), info).close()

    expect(() => setBookCoverImage(libraryDir, 'O Último Dragão', 'lombada', image(1))).toThrow(StructureError)
    expect(setBookCoverImage(libraryDir, 'O Último Dragão', 'front', image(1))).toEqual({ front: screen(1) })

    // A estante mostra só a capa; a Visão geral recebe as duas.
    setBookCoverImage(libraryDir, 'O Último Dragão', 'back', image(2))
    const [entry] = listBooks(libraryDir)
    expect(entry).toMatchObject({ status: 'ok', coverImage: screen(1) })
    expect(getBookOverview(libraryDir, 'O Último Dragão').coverImages).toEqual({ front: screen(1), back: screen(2) })

    removeBookCoverImage(libraryDir, 'O Último Dragão', 'front')
    expect(listBooks(libraryDir)[0]).not.toHaveProperty('coverImage')
    expect(getBookOverview(libraryDir, 'O Último Dragão').coverImages).toEqual({ back: screen(2) })
  })

  it('livro de antes da imagem de capa (versão 21) abre sem imagem, com os enfeites de sempre', () => {
    const file = join(dir, 'antigo.inkbound')
    const old = openDatabase(file)
    migrate(old, MIGRATIONS.slice(0, 21))
    insertOldBook(old, info, now)
    old.close()

    const opened = openBookFile(file)
    try {
      expect(getCoverImage(opened, 'front')).toBeNull()
      expect(getBook(opened)?.cover.art).toBe('constellation')
      expect(setCoverImage(opened, 'front', image(3), now)).toEqual({ front: screen(3) })
    } finally {
      opened.close()
    }
  })
})
