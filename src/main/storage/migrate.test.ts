import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from './database'
import { StorageError } from './errors'
import { getSchemaVersion, migrate, type Migration } from './migrate'
import { MIGRATIONS } from './migrations'

// Migrações de mentira, só para testar o mecanismo.
const v1: Migration = {
  version: 1,
  name: '001_notas',
  sql: 'CREATE TABLE note (id INTEGER PRIMARY KEY, text TEXT NOT NULL);'
}
const v2: Migration = {
  version: 2,
  name: '002_cor',
  sql: "ALTER TABLE note ADD COLUMN color TEXT NOT NULL DEFAULT 'amarelo';"
}
// A primeira instrução funciona, a segunda falha: nada disso pode sobrar no banco.
const v2Broken: Migration = {
  version: 2,
  name: '002_quebrada',
  sql: 'CREATE TABLE temp_x (id INTEGER); INSERT INTO tabela_que_nao_existe VALUES (1);'
}

let db: DatabaseSync

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

function tableExists(name: string): boolean {
  return db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name) !== undefined
}

describe('migrate', () => {
  it('aplica todas as migrações num banco novo', () => {
    expect(migrate(db, [v1, v2])).toBe(2)
    db.exec("INSERT INTO note (text) VALUES ('ideia')")
    expect(db.prepare('SELECT color FROM note').get()).toEqual({ color: 'amarelo' })
  })

  it('rodar de novo não faz nada (cada migração roda uma vez só)', () => {
    migrate(db, [v1, v2])
    expect(() => migrate(db, [v1, v2])).not.toThrow()
    expect(getSchemaVersion(db)).toBe(2)
  })

  it('aplica só as que faltam e preserva os dados existentes', () => {
    migrate(db, [v1])
    db.exec("INSERT INTO note (text) VALUES ('escrita antes da atualização')")

    migrate(db, [v1, v2])

    expect(db.prepare('SELECT text, color FROM note').all()).toEqual([
      { text: 'escrita antes da atualização', color: 'amarelo' }
    ])
  })

  it('migração com erro desfaz tudo, inclusive o número da versão', () => {
    migrate(db, [v1])
    expect(() => migrate(db, [v1, v2Broken])).toThrow(/tabela_que_nao_existe/)
    expect(getSchemaVersion(db)).toBe(1)
    expect(tableExists('temp_x')).toBe(false)
  })

  it('recusa um banco gravado por uma versão mais nova do app', () => {
    migrate(db, [v1, v2])
    try {
      migrate(db, [v1])
      expect.unreachable('deveria ter falhado')
    } catch (error) {
      expect(error).toBeInstanceOf(StorageError)
      expect((error as StorageError).code).toBe('too-new')
    }
  })

  it('acusa erro de programação se a lista pular uma versão', () => {
    expect(() => migrate(db, [v2])).toThrow(/fora de ordem/)
  })
})

describe('migrações do app', () => {
  it('criam a tabela do livro e deixam o banco na última versão', () => {
    expect(migrate(db, MIGRATIONS)).toBe(MIGRATIONS.length)
    expect(tableExists('book')).toBe(true)
  })
})
