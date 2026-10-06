import { mkdtempSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import { getBook, updateBook } from '../repositories/book-repo'
import { removeTempDir } from '../test-helpers'
import { createBookFile, openBookFile } from './book-file'
import { StorageError } from './errors'
import { getSchemaVersion, type Migration } from './migrate'
import { MIGRATIONS } from './migrations'
import {
  createSafetyCopy,
  KEEP_SAFETY_COPIES,
  listSafetyCopies,
  needsSafetyCopy,
  restoreLatestSafetyCopy,
  SAFETY_DIR_NAME
} from './safety-copy'

const info: BookInfo = {
  title: 'O Último Dragão',
  author: 'Camila',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}

let dir: string
let file: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  file = join(dir, 'livro.inkbound')
  createBookFile(file, info).close()
})

afterEach(async () => {
  await removeTempDir(dir)
})

// Lê o título direto de um arquivo, sem passar pelo openBookFile.
function titleIn(path: string): string {
  const db = new DatabaseSync(path, { readOnly: true })
  const row = db.prepare('SELECT title FROM book').get() as { title: string }
  db.close()
  return row.title
}

// Estraga a página 2 do arquivo (onde fica a tabela do livro).
function damage(path: string): void {
  const bytes = readFileSync(path)
  bytes.fill(0xab, 4096, 8192)
  writeFileSync(path, bytes)
}

describe('createSafetyCopy', () => {
  it('cria uma cópia completa, com o motivo no nome, num arquivo só', () => {
    const db = openBookFile(file)
    const copyPath = createSafetyCopy(db, file, 'abertura', new Date('2026-10-03T19:28:20.483Z'))
    db.close()

    expect(readdirSync(join(dir, SAFETY_DIR_NAME))).toEqual(['2026-10-03T19-28-20-483Z abertura.inkbound'])
    expect(titleIn(copyPath)).toBe('O Último Dragão')
  })

  it(`guarda só as ${KEEP_SAFETY_COPIES} mais recentes`, () => {
    const db = openBookFile(file)
    for (let day = 1; day <= KEEP_SAFETY_COPIES + 2; day++) {
      createSafetyCopy(db, file, 'abertura', new Date(Date.UTC(2026, 9, day)))
    }
    db.close()

    const copies = listSafetyCopies(file).map((copy) => copy.fileName)
    expect(copies).toHaveLength(KEEP_SAFETY_COPIES)
    expect(copies[0]).toMatch(/^2026-10-12/) // a mais recente primeiro
    expect(copies.at(-1)).toMatch(/^2026-10-03/) // dias 1 e 2 foram apagados
  })
})

describe('needsSafetyCopy', () => {
  it('sem cópia: precisa; logo depois de copiar: não; depois de escrever no livro: precisa', () => {
    expect(needsSafetyCopy(file)).toBe(true)

    let db = openBookFile(file)
    const copyPath = createSafetyCopy(db, file, 'abertura')
    db.close()
    expect(needsSafetyCopy(file)).toBe(false)

    // No Windows, a cópia e a escrita logo abaixo podem ganhar a mesma hora de
    // modificação (o relógio não anda entre as duas). No uso real passam segundos.
    // Simula isso: livro e cópia "parados" desde 1 minuto atrás; só a escrita muda o livro.
    const aMinuteAgo = new Date(Date.now() - 60_000)
    utimesSync(file, aMinuteAgo, aMinuteAgo)
    utimesSync(copyPath, aMinuteAgo, aMinuteAgo)

    db = openBookFile(file)
    updateBook(db, { ...info, title: 'Título novo' }, new Date())
    db.close()
    expect(needsSafetyCopy(file)).toBe(true)
  })
})

describe('cópia antes de atualizar a estrutura do livro', () => {
  // Uma "versão 2" de mentira, só para simular uma atualização do app.
  const withV2: Migration[] = [
    ...MIGRATIONS,
    { version: MIGRATIONS.length + 1, name: 'teste', sql: 'CREATE TABLE extra (id INTEGER PRIMARY KEY);' }
  ]

  it('guarda o livro como estava antes de migrar', () => {
    const db = openBookFile(file, withV2)
    expect(getSchemaVersion(db)).toBe(withV2.length)
    db.close()

    const [copy] = listSafetyCopies(file)
    expect(copy?.fileName).toMatch(new RegExp(`antes-da-versao-${withV2.length}\\.inkbound$`))
    const before = new DatabaseSync(copy!.path, { readOnly: true })
    expect(getSchemaVersion(before)).toBe(MIGRATIONS.length) // a cópia ficou na versão antiga
    before.close()
  })

  it('sem atualização pendente, não faz cópia', () => {
    openBookFile(file).close()
    expect(listSafetyCopies(file)).toEqual([])
  })
})

describe('restoreLatestSafetyCopy', () => {
  it('recupera um livro danificado e guarda o arquivo estragado', () => {
    const db = openBookFile(file)
    createSafetyCopy(db, file, 'abertura')
    db.close()
    damage(file)
    expect(() => openBookFile(file)).toThrow(StorageError)

    restoreLatestSafetyCopy(file)

    const restored = openBookFile(file)
    expect(getBook(restored)?.title).toBe('O Último Dragão')
    restored.close()
    expect(readdirSync(join(dir, SAFETY_DIR_NAME)).some((name) => name.endsWith('.danificado'))).toBe(true)
  })

  it('pula uma cópia estragada e usa a anterior que está boa', () => {
    const db = openBookFile(file)
    createSafetyCopy(db, file, 'abertura', new Date('2026-10-01T10:00:00Z'))
    const newest = createSafetyCopy(db, file, 'abertura', new Date('2026-10-02T10:00:00Z'))
    db.close()
    damage(newest)
    damage(file)

    const used = restoreLatestSafetyCopy(file)
    expect(used.fileName).toMatch(/^2026-10-01/)
    expect(titleIn(file)).toBe('O Último Dragão')
  })

  it('sem nenhuma cópia boa: avisa e não mexe no arquivo', () => {
    damage(file)
    const before = readFileSync(file)
    expect(() => restoreLatestSafetyCopy(file)).toThrow(StorageError)
    expect(readFileSync(file).equals(before)).toBe(true)
  })
})
