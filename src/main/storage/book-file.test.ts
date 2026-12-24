import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_COVER_DESIGN, type BookInfo } from '../../shared/book'
import { getBook } from '../repositories/book-repo'
import { insertOldBook, removeTempDir } from '../test-helpers'
import { createBookFile, openBookFile } from './book-file'
import { openDatabase } from './database'
import { StorageError, type StorageErrorCode } from './errors'
import { getSchemaVersion, migrate } from './migrate'
import { MIGRATIONS } from './migrations'
import { listSafetyCopies } from './safety-copy'

const info: BookInfo = {
  title: 'O Último Dragão',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}
const createdAt = new Date('2026-10-03T12:00:00.000Z')

let dir: string
let file: string
const opened: DatabaseSync[] = []

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  file = join(dir, 'livro.inkbound')
})

afterEach(async () => {
  // No Windows, um arquivo aberto não pode ser apagado: fecha tudo antes.
  for (const db of opened.splice(0)) if (db.isOpen) db.close()
  await removeTempDir(dir)
})

// Guarda a conexão para ser fechada no final do teste.
function keep(db: DatabaseSync): DatabaseSync {
  opened.push(db)
  return db
}

function expectStorageError(action: () => unknown, code: StorageErrorCode): void {
  try {
    action()
    expect.unreachable('deveria ter falhado')
  } catch (error) {
    expect(error).toBeInstanceOf(StorageError)
    expect((error as StorageError).code).toBe(code)
  }
}

describe('createBookFile', () => {
  it('cria o livro, e ao reabrir os dados estão lá', () => {
    createBookFile(file, info, createdAt).close()

    const db = keep(openBookFile(file))
    expect(getBook(db)).toEqual({
      ...info,
      cover: DEFAULT_COVER_DESIGN, // sem enfeites escolhidos, a combinação preferida dela
      synopsis: {},
      shelf: 'writing', // todo livro começa em Em andamento
      createdAt: '2026-10-03T12:00:00.000Z',
      updatedAt: '2026-10-03T12:00:00.000Z'
    })
  })

  it('o arquivo novo já fica na última versão do banco', () => {
    const db = keep(createBookFile(file, info))
    expect(getSchemaVersion(db)).toBe(MIGRATIONS.length)
  })

  it('ao fechar, sobra um único arquivo (seguro para copiar para o HD)', () => {
    createBookFile(file, info).close()
    expect(readdirSync(dir)).toEqual(['livro.inkbound'])
  })

  it('nunca sobrescreve um livro que já existe', () => {
    createBookFile(file, info).close()
    expectStorageError(() => createBookFile(file, { ...info, title: 'Outro livro' }), 'already-exists')

    const db = keep(openBookFile(file))
    expect(getBook(db)?.title).toBe('O Último Dragão')
  })

  it('guarda o título exatamente como digitado, mesmo com aspas e ponto e vírgula', () => {
    const title = `O "livro"; DROP TABLE book; --`
    createBookFile(file, { ...info, title }).close()
    const db = keep(openBookFile(file))
    expect(getBook(db)?.title).toBe(title)
  })

  it('recusa título vazio e não deixa arquivo pela metade', () => {
    expect(() => createBookFile(file, { ...info, title: '   ' })).toThrow(/CHECK/)
    expect(readdirSync(dir)).toEqual([])
  })

  it('recusa livro sem nenhum idioma', () => {
    expect(() => createBookFile(file, { ...info, languages: [] })).toThrow(/CHECK/)
    expect(readdirSync(dir)).toEqual([])
  })
})

describe('openBookFile', () => {
  it('falha se o arquivo não existe, sem criar um livro vazio no lugar', () => {
    expectStorageError(() => openBookFile(file), 'not-found')
    expect(existsSync(file)).toBe(false)
  })

  it('reconhece um arquivo que não é um livro', () => {
    writeFileSync(file, 'isto não é um banco de dados, só um texto qualquer '.repeat(10))
    expectStorageError(() => openBookFile(file), 'corrupt')
  })

  it('reconhece um livro com parte do conteúdo danificada', () => {
    createBookFile(file, info).close()
    // O SQLite guarda os dados em páginas de 4096 bytes. A página 1 tem o cabeçalho;
    // a página 2 guarda a tabela "book". Estraga a página 2 com bytes aleatórios.
    const bytes = readFileSync(file)
    bytes.fill(0xab, 4096, 8192)
    writeFileSync(file, bytes)

    expectStorageError(() => openBookFile(file), 'corrupt')
  })

  it('livro da versão 1 (antes do manuscrito) é atualizado ao abrir, sem perder nada', () => {
    // Monta um livro como ele era antes da migração 002.
    const old = openDatabase(file)
    migrate(old, MIGRATIONS.slice(0, 1))
    insertOldBook(old, info, createdAt)
    old.close()

    const db = keep(openBookFile(file))
    expect(getSchemaVersion(db)).toBe(MIGRATIONS.length)
    expect(getBook(db)?.title).toBe('O Último Dragão')
    expect(db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name = 'manuscript_item'").get()).toEqual({ n: 1 })
    expect(db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name = 'text_version'").get()).toEqual({ n: 1 })
    // A cópia de segurança foi feita antes, ainda na versão 1. O nome diz para qual versão o livro foi.
    expect(listSafetyCopies(file).map((copy) => copy.fileName)).toEqual([
      expect.stringMatching(new RegExp(`antes-da-versao-${MIGRATIONS.length}\\.inkbound$`))
    ])
  })

  it('livro de antes das estantes (versão 19) abre em Em andamento', () => {
    const old = openDatabase(file)
    migrate(old, MIGRATIONS.slice(0, 19))
    insertOldBook(old, info, createdAt)
    old.close()

    const db = keep(openBookFile(file))
    expect(getBook(db)?.shelf).toBe('writing')
    // O banco também recusa uma estante que não existe (a última linha de defesa).
    expect(() => db.exec("UPDATE book SET shelf = 'lixo' WHERE id = 1")).toThrow(/CHECK/)
  })

  it('livro de antes dos enfeites da capa (versão 20) ganha a combinação preferida dela', () => {
    const old = openDatabase(file)
    migrate(old, MIGRATIONS.slice(0, 20))
    insertOldBook(old, { ...info, coverColor: 'night' }, createdAt)
    old.close()

    const db = keep(openBookFile(file))
    const book = getBook(db)
    // A cor de cada livro fica; os enfeites são os da combinação preferida.
    expect(book?.coverColor).toBe('night')
    expect(book?.cover).toEqual({ art: 'constellation', frame: 'single', top: 'laurel', bottom: 'star' })
    expect(book?.cover).toEqual(DEFAULT_COVER_DESIGN)
  })

  it('livro de antes da sinopse (versão 22) abre sem nenhuma, com o resto como estava', () => {
    const old = openDatabase(file)
    migrate(old, MIGRATIONS.slice(0, 22))
    insertOldBook(old, info, createdAt)
    old.close()

    const db = keep(openBookFile(file))
    expect(getBook(db)).toMatchObject({ title: info.title, languages: info.languages, synopsis: {} })
  })

  it('um enfeite desconhecido no arquivo vira o da combinação padrão, sem quebrar a capa', () => {
    const db = keep(createBookFile(file, info))
    db.exec("UPDATE book SET cover_art = 'dragao', cover_frame = 'celeste' WHERE id = 1")
    expect(getBook(db)?.cover).toEqual(DEFAULT_COVER_DESIGN)
  })

  it('reconhece um livro gravado por uma versão mais nova do app', () => {
    const db = createBookFile(file, info)
    db.exec(`PRAGMA user_version = ${MIGRATIONS.length + 1}`)
    db.close()
    expectStorageError(() => openBookFile(file), 'too-new')
  })
})
