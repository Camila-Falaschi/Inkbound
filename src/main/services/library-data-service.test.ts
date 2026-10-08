import { existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { StorageError } from '../storage/errors'
import { libraryFilePath, LIBRARY_DIR_NAME, openLibraryFile } from '../storage/library-file'
import { SAFETY_DIR_NAME } from '../storage/safety-copy'
import { removeTempDir } from '../test-helpers'
import { createBook, listBooks } from './library-service'
import { getLibraryData, latestLibraryCopyAt, restoreLibraryData } from './library-data-service'

let libraryDir: string

beforeEach(() => {
  libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
})

afterEach(async () => {
  await removeTempDir(join(libraryDir, '..'))
})

// Grava direto no banco, só para testar as contagens (as telas de criar vêm no C1 e no S1).
function insertRows(sql: string): void {
  const db = openLibraryFile(libraryDir)
  try {
    db.exec(sql)
  } finally {
    db.close()
  }
}

describe('banco da biblioteca', () => {
  it('nasce vazio na primeira vez, numa pasta que a estante ignora', () => {
    createBook(libraryDir, { title: 'O Último Dragão', author: '', genre: '', languages: ['pt-BR'], coverColor: 'green' })
    expect(getLibraryData(libraryDir)).toEqual({ fragments: 0, seeds: 0 })
    expect(existsSync(libraryFilePath(libraryDir))).toBe(true)
    expect(listBooks(libraryDir).map((entry) => entry.folderName)).toEqual(['O Último Dragão'])
  })

  it('conta fragmentos e seeds fora da lixeira; seed promovida sai do quadro', () => {
    getLibraryData(libraryDir)
    insertRows(`
      INSERT INTO fragment (id, kind, text, created_at, updated_at) VALUES ('f1', 'phrase', 'A casa guardava as vozes.', 'x', 'x');
      INSERT INTO fragment (id, kind, text, created_at, updated_at, deleted_at) VALUES ('f2', 'word', 'petricor', 'x', 'x', 'x');
      INSERT INTO seed (id, premise, created_at, updated_at) VALUES ('s1', 'Um faroleiro recebe cartas para o mar.', 'x', 'x');
      INSERT INTO seed (id, premise, created_at, updated_at, promoted_at) VALUES ('s2', 'A última encadernadora.', 'x', 'x', 'x');
    `)
    expect(getLibraryData(libraryDir)).toEqual({ fragments: 1, seeds: 1 })
  })

  it('o banco recusa dados inválidos (tipo de fragmento, pull fora de 1–3)', () => {
    getLibraryData(libraryDir)
    expect(() =>
      insertRows(`INSERT INTO fragment (id, kind, text, created_at, updated_at) VALUES ('f', 'image', 'x', 'x', 'x')`)
    ).toThrow()
    expect(() =>
      insertRows(`INSERT INTO seed (id, premise, pull, created_at, updated_at) VALUES ('s', 'x', 4, 'x', 'x')`)
    ).toThrow()
  })

  it('cópia de segurança na abertura (quando pedida), na pasta .seguranca da biblioteca', () => {
    const safetyDir = join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME)
    getLibraryData(libraryDir, { safetyCopy: true }) // acabou de nascer, vazio: sem cópia
    expect(existsSync(safetyDir)).toBe(false)
    expect(latestLibraryCopyAt(libraryDir)).toBeNull()

    getLibraryData(libraryDir, { safetyCopy: true }) // já existia: primeira cópia
    expect(readdirSync(safetyDir)).toHaveLength(1)
    getLibraryData(libraryDir, { safetyCopy: true }) // não mudou desde a cópia: não repete
    expect(readdirSync(safetyDir)).toHaveLength(1)
    expect(latestLibraryCopyAt(libraryDir)).not.toBeNull()
  })

  it('banco danificado: erro claro; restaurar volta a cópia e guarda o estragado', () => {
    getLibraryData(libraryDir)
    getLibraryData(libraryDir, { safetyCopy: true }) // cópia de abertura
    writeFileSync(libraryFilePath(libraryDir), 'não é um banco de dados '.repeat(10))

    expect(() => getLibraryData(libraryDir)).toThrow(StorageError)
    restoreLibraryData(libraryDir)
    expect(getLibraryData(libraryDir)).toEqual({ fragments: 0, seeds: 0 })
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith('biblioteca.inkbound.danificado'))).toBe(true)
  })
})
