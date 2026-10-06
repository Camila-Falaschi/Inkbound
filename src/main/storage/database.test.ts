import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { removeTempDir } from '../test-helpers'
import { openDatabase, transaction } from './database'

// Cada teste usa uma pasta temporária própria, apagada no final.
let dir: string
let db: DatabaseSync

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  db = openDatabase(join(dir, 'teste.db'))
  db.exec('CREATE TABLE item (id INTEGER PRIMARY KEY, name TEXT NOT NULL)')
})

afterEach(async () => {
  if (db.isOpen) db.close()
  await removeTempDir(dir)
})

function count(): number {
  return (db.prepare('SELECT count(*) AS n FROM item').get() as { n: number }).n
}

describe('openDatabase', () => {
  it('liga as configurações de segurança dos dados', () => {
    expect(db.prepare('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' })
    expect(db.prepare('PRAGMA synchronous').get()).toEqual({ synchronous: 2 }) // 2 = FULL
    expect(db.prepare('PRAGMA foreign_keys').get()).toEqual({ foreign_keys: 1 })
  })

  it('recusa um registro apontando para outro que não existe (chave estrangeira)', () => {
    db.exec('CREATE TABLE child (id INTEGER PRIMARY KEY, item_id INTEGER NOT NULL REFERENCES item(id))')
    expect(() => db.exec('INSERT INTO child (item_id) VALUES (999)')).toThrow(/FOREIGN KEY/)
  })
})

describe('transaction', () => {
  it('grava tudo quando dá certo', () => {
    transaction(db, () => {
      db.exec("INSERT INTO item (name) VALUES ('um')")
      db.exec("INSERT INTO item (name) VALUES ('dois')")
    })
    expect(count()).toBe(2)
  })

  it('desfaz tudo quando algo falha no meio', () => {
    expect(() =>
      transaction(db, () => {
        db.exec("INSERT INTO item (name) VALUES ('um')")
        throw new Error('falha simulada')
      })
    ).toThrow('falha simulada')
    expect(count()).toBe(0)
    expect(db.isTransaction).toBe(false)
  })

  it('devolve o resultado do trabalho', () => {
    const result = transaction(db, () => 42)
    expect(result).toBe(42)
  })

  it('recusa transação dentro de transação', () => {
    expect(() => transaction(db, () => transaction(db, () => 1))).toThrow(/aninhada/)
    expect(db.isTransaction).toBe(false)
  })
})
