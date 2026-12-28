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
  addScopeGrammarException,
  asGrammarExceptionInput,
  grammarWords,
  removeGrammarException,
  removeScopeGrammarException,
  scopeGrammarWords
} from './grammar-exception-service'
import { addFragment, listCommonplace } from './library-data-service'
import { createBook } from './library-service'
import { StructureError } from './manuscript-service'
import { addPlace, savePlace } from './place-service'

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

const now = new Date('2026-12-02T10:00:00.000Z')

function input(raw: Record<string, unknown>) {
  return asGrammarExceptionInput(raw)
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

  it('recusa tipo desconhecido, idioma que o app não tem, vazio e grande demais', () => {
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

describe('o que não é erro no Stories Board e no Commonplace (ajuste 25)', () => {
  it('tem a própria lista, separada da dos livros', () => {
    const libraryDir = join(dir, 'Livros')
    const created = createBook(libraryDir, info)
    if (created.status !== 'created') throw new Error('o livro de teste não foi criado')
    const { folderName } = created
    const mine = addScopeGrammarException(libraryDir, null, { kind: 'word', language: 'it-IT', value: ' draghetto ' })
    const book = addScopeGrammarException(libraryDir, folderName, { kind: 'word', language: 'pt-BR', value: 'Arken' })

    // Vale qualquer idioma do app (nenhum livro aqui tem italiano) e não há nomes.
    expect(mine.value).toBe('draghetto')
    expect(scopeGrammarWords(libraryDir, null)).toEqual({ exceptions: [mine], names: [] })
    expect(scopeGrammarWords(libraryDir, folderName).exceptions).toEqual([book])

    removeScopeGrammarException(libraryDir, null, mine.id)
    expect(scopeGrammarWords(libraryDir, null).exceptions).toEqual([])
    expect(scopeGrammarWords(libraryDir, folderName).exceptions).toEqual([book])
  })

  it('um livro aceita uma palavra num idioma que ele não tem (uma nota em português, ajuste 40)', () => {
    const libraryDir = join(dir, 'Livros')
    const created = createBook(libraryDir, { ...info, languages: ['en-US'] })
    if (created.status !== 'created') throw new Error('o livro de teste não foi criado')
    const word = addScopeGrammarException(libraryDir, created.folderName, { kind: 'word', language: 'pt-BR', value: 'Arken' })
    expect(scopeGrammarWords(libraryDir, created.folderName).exceptions).toEqual([word])
  })

  it('só null é a biblioteca: outro pedido estranho é recusado', () => {
    const libraryDir = join(dir, 'Livros')
    addFragment(libraryDir, { kind: 'phrase', text: 'O mar lembra.' })
    for (const scope of [undefined, '', 0, {}]) expect(() => scopeGrammarWords(libraryDir, scope)).toThrow()
    expect(() => addScopeGrammarException(libraryDir, null, { kind: 'word', language: 'fr-FR', value: 'x' })).toThrow(StructureError)
    expect(listCommonplace(libraryDir)).toHaveLength(1)
  })
})
