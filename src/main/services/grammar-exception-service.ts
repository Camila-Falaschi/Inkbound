import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { LANGUAGES } from '../../shared/book'
import {
  GRAMMAR_CONTEXT,
  GRAMMAR_EXCEPTION_KINDS,
  type BookGrammarWords,
  type GrammarException,
  type GrammarExceptionInput,
  type GrammarScope
} from '../../shared/grammar'
import { withLibrary } from './library-data-service'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'
import { asRecordId } from './text-input'

// O que não é erro para o corretor, neste livro (etapa G3; ver a migração 019 e
// shared/grammar.ts). As poucas consultas ficam aqui mesmo (não precisam de um repo).
// A tela filtra os erros com isto: tirar ou pôr algo muda os sublinhados na hora, sem
// revisar de novo.
//
// O Stories Board e o Commonplace (ajuste 25) têm uma lista só deles, no banco da
// biblioteca (migração 009 de lá, a mesma tabela): o escopo null. Não há nomes de
// personagens nem lugares ali, e vale qualquer idioma do app.

/** O maior trecho, palavra ou id de regra aceito (um erro de verdade é bem menor). */
const MAX_VALUE = 200
/** A maior explicação guardada de uma regra desligada. */
const MAX_LABEL = 500

const COLUMNS = `id, kind, language, value, rule_id AS ruleId, before, after, label, created_at AS createdAt`

// --- Regras, com o livro já aberto -----------------------------------------------------

/** As exceções guardadas (num livro ou na biblioteca), na ordem em que entraram. */
export function listGrammarExceptions(db: DatabaseSync): GrammarException[] {
  return db
    .prepare(`SELECT ${COLUMNS} FROM grammar_exception ORDER BY created_at, rowid`)
    .all() as unknown as GrammarException[]
}

/** Tudo o que não é erro no livro: as exceções e os nomes dele. */
export function grammarWords(db: DatabaseSync): BookGrammarWords {
  const names = db
    .prepare(
      `SELECT name FROM character WHERE deleted_at IS NULL AND trim(name) <> ''
       UNION SELECT a.alias FROM character_alias a JOIN character c ON c.id = a.character_id WHERE c.deleted_at IS NULL
       UNION SELECT name FROM place WHERE deleted_at IS NULL AND trim(name) <> ''`
    )
    .all() as unknown as { name: string }[]
  return { exceptions: listGrammarExceptions(db), names: names.map((row) => row.name.trim()) }
}

/** Guarda uma exceção. Se a mesma já existe, devolve a que já estava. */
export function addGrammarException(db: DatabaseSync, input: GrammarExceptionInput, now = new Date()): GrammarException {
  const same = db
    .prepare(
      `SELECT ${COLUMNS} FROM grammar_exception
       WHERE kind = ? AND language = ? AND value = ? AND rule_id = ? AND before = ? AND after = ?`
    )
    .get(input.kind, input.language, input.value, input.ruleId, input.before, input.after) as GrammarException | undefined
  if (same) return same
  const id = randomUUID()
  db.prepare(
    `INSERT INTO grammar_exception (id, kind, language, value, rule_id, before, after, label, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.kind, input.language, input.value, input.ruleId, input.before, input.after, input.label, now.toISOString())
  return { ...input, id, createdAt: now.toISOString() }
}

/** Tira da lista (o erro volta a aparecer). Já tirada: nada acontece. */
export function removeGrammarException(db: DatabaseSync, id: string): void {
  db.prepare('DELETE FROM grammar_exception WHERE id = ?').run(id)
}

// --- No livro ou na biblioteca (abre, faz, fecha) ---------------------------------------
//
// "scope" vem da tela: a pasta do livro, ou null = o Stories Board e o Commonplace.
// Qualquer outra coisa (undefined, número...) vai para o withBook, que recusa.

const isLibrary = (scope: unknown): scope is Extract<GrammarScope, null> => scope === null

export function scopeGrammarWords(libraryDir: string, scope: unknown): BookGrammarWords {
  if (isLibrary(scope)) return withLibrary(libraryDir, (db) => ({ exceptions: listGrammarExceptions(db), names: [] }))
  return withBook(libraryDir, scope, (db) => grammarWords(db))
}

export function addScopeGrammarException(libraryDir: string, scope: unknown, input: unknown): GrammarException {
  // Num livro também vale qualquer idioma do app: uma nota pode estar em português num
  // livro só em inglês (ajuste 40).
  const exception = asGrammarExceptionInput(input)
  if (isLibrary(scope)) return withLibrary(libraryDir, (db) => addGrammarException(db, exception))
  return withBook(libraryDir, scope, (db) => addGrammarException(db, exception))
}

export function removeScopeGrammarException(libraryDir: string, scope: unknown, id: unknown): void {
  const exceptionId = asRecordId(id, 'exceção')
  if (isLibrary(scope)) withLibrary(libraryDir, (db) => removeGrammarException(db, exceptionId))
  else withBook(libraryDir, scope, (db) => removeGrammarException(db, exceptionId))
}

// --- Conferências -------------------------------------------------------------------

/** O que a tela mandou, conferido: tipo conhecido, idioma do app, tamanhos dentro do limite. */
export function asGrammarExceptionInput(value: unknown): GrammarExceptionInput {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const kind = GRAMMAR_EXCEPTION_KINDS.find((item) => item === raw['kind'])
  if (!kind) throw new StructureError('Tipo de exceção desconhecido.')
  const language = LANGUAGES.find((item) => item === raw['language'])
  if (!language) throw new StructureError('Idioma desconhecido.')
  const text = (key: string, max: number) => {
    const item = raw[key]
    if (item === undefined || item === null) return ''
    if (typeof item !== 'string' || item.length > max) throw new StructureError('Exceção do corretor inválida.')
    return item
  }
  const input: GrammarExceptionInput = {
    kind,
    language,
    value: text('value', MAX_VALUE),
    ruleId: kind === 'ignore' ? text('ruleId', MAX_VALUE) : '',
    before: kind === 'ignore' ? text('before', GRAMMAR_CONTEXT) : '',
    after: kind === 'ignore' ? text('after', GRAMMAR_CONTEXT) : '',
    label: kind === 'rule' ? text('label', MAX_LABEL) : ''
  }
  // A palavra do dicionário vale sem os espaços das pontas; os outros, exatamente como vieram.
  if (kind === 'word') input.value = input.value.trim()
  if (input.value === '') throw new StructureError('Exceção do corretor vazia.')
  return input
}
