import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import { createBookFile } from '../storage/book-file'
import { removeTempDir } from '../test-helpers'
import { addCharacter, saveCharacter, trashCharacter } from './character-service'
import {
  addGrammarException,
  asGrammarExceptionInput,
  grammarWords,
  removeGrammarException
} from './grammar-exception-service'
import { StructureError } from './manuscript-service'
import { addPlace, savePlace } from './place-service'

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

const now = new Date('2026-12-02T10:00:00.000Z')

function input(raw: Record<string, unknown>) {
  return asGrammarExceptionInput(raw, info.languages)
}

describe('o que não é erro no livro', () => {
  it('guarda ignorados, palavras e regras, cada um no seu idioma, e tira', () => {
    const ignore = addGrammarException(
      db,
      input({ kind: 'ignore', language: 'pt-BR', value: 'Nós vai', ruleId: 'CONCORDANCIA', before: 'disse: ', after: ' embora' }),
      now
    )
    const word = addGrammarException(db, input({ kind: 'word', language: 'en-US', value: '  dragonkin ' }), now)
    const rule = addGrammarException(
      db,
      input({ kind: 'rule', language: 'pt-BR', value: 'VIRGULA', label: 'Falta uma vírgula.' }),
      now
    )
    expect(word.value).toBe('dragonkin')
    expect(grammarWords(db).exceptions).toEqual([ignore, word, rule])

    removeGrammarException(db, word.id)
    expect(grammarWords(db).exceptions.map((item) => item.kind)).toEqual(['ignore', 'rule'])
  })

  it('o mesmo não entra duas vezes', () => {
    const first = addGrammarException(db, input({ kind: 'word', language: 'pt-BR', value: 'Arken' }), now)
    const again = addGrammarException(db, input({ kind: 'word', language: 'pt-BR', value: 'Arken' }), now)
    expect(again.id).toBe(first.id)
    expect(grammarWords(db).exceptions).toHaveLength(1)
  })

  it('só guarda o que serve para cada tipo', () => {
    const word = input({ kind: 'word', language: 'pt-BR', value: 'Arken', ruleId: 'X', before: 'a', label: 'b' })
    expect(word).toMatchObject({ ruleId: '', before: '', after: '', label: '' })
  })

  it('recusa tipo desconhecido, idioma que o livro não tem, vazio e grande demais', () => {
    expect(() => input({ kind: 'outro', language: 'pt-BR', value: 'x' })).toThrow(StructureError)
    expect(() => input({ kind: 'word', language: 'fr-FR', value: 'x' })).toThrow(StructureError)
    expect(() => input({ kind: 'word', language: 'pt-BR', value: '   ' })).toThrow(StructureError)
    expect(() => input({ kind: 'word', language: 'pt-BR', value: 'x'.repeat(201) })).toThrow(StructureError)
    expect(() => input({ kind: 'ignore', language: 'pt-BR', value: 'x', before: 'y'.repeat(25) })).toThrow(StructureError)
  })

  it('os nomes vêm dos personagens (com apelidos) e dos lugares, fora da lixeira', () => {
    const kael = addCharacter(db, now)
    saveCharacter(db, kael.id, { name: 'Kael Arden', aliases: ['Kae'] }, now)
    const gone = addCharacter(db, now)
    saveCharacter(db, gone.id, { name: 'Velho Tobias', aliases: ['Tobi'] }, now)
    trashCharacter(db, gone.id, now)
    addCharacter(db, now) // sem nome: não entra
    const arken = addPlace(db, now)
    savePlace(db, arken.id, { name: 'Arken' }, now)

    expect(grammarWords(db).names.sort()).toEqual(['Arken', 'Kae', 'Kael Arden'])
  })
})
