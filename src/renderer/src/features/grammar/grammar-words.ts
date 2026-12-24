import { useSyncExternalStore } from 'react'
import type { Language } from '../../../../shared/book'
import {
  GRAMMAR_CONTEXT,
  type BookGrammarWords,
  type GrammarException,
  type GrammarExceptionInput,
  type GrammarIssue,
  type GrammarScope
} from '../../../../shared/grammar'

// O que não é erro neste livro (G3), do lado da tela:
// - filterFor: tira dos erros de um parágrafo os ignorados naquele lugar, as palavras do
//   dicionário, os nomes do livro e as regras desligadas. Os erros guardados (o que a
//   LanguageTool respondeu) não mudam: pôr ou tirar algo redesenha na hora, sem revisar;
// - a memória do livro aberto (useGrammarWords), a mesma para as duas colunas do lado a
//   lado: pôr algo numa coluna vale na outra (no mesmo idioma).
//
// O Stories Board e o Commonplace têm a lista deles (ajuste 25): o escopo null.

/** Os erros de um parágrafo que continuam aparecendo. */
export type IssueFilter = (paragraph: string, issues: GrammarIssue[]) => GrammarIssue[]

export const keepAll: IssueFilter = (_paragraph, issues) => issues

/** As palavras de um nome ("Kael Arden" → Kael, Arden). */
export function wordsOf(text: string): string[] {
  return text.split(/[^\p{L}\p{N}]+/u).filter((word) => word !== '')
}

/** O trecho marcado e um pedacinho do texto antes e depois (o "lugar" de um Ignorar). */
export function placeOf(paragraph: string, issue: GrammarIssue) {
  const end = issue.offset + issue.length
  return {
    text: paragraph.slice(issue.offset, end),
    before: paragraph.slice(Math.max(0, issue.offset - GRAMMAR_CONTEXT), issue.offset),
    after: paragraph.slice(end, end + GRAMMAR_CONTEXT)
  }
}

export function filterFor(words: BookGrammarWords, language: Language): IssueFilter {
  const mine = words.exceptions.filter((item) => item.language === language)
  const lower = (text: string) => text.toLocaleLowerCase(language)
  // As palavras que não são erro: as do dicionário (deste idioma) e as dos nomes (dos dois).
  const known = new Set(
    [...mine.filter((item) => item.kind === 'word').map((item) => item.value), ...words.names]
      .flatMap(wordsOf)
      .map(lower)
  )
  const rules = new Set(mine.filter((item) => item.kind === 'rule').map((item) => item.value))
  const ignored = new Set(
    mine.filter((item) => item.kind === 'ignore').map((item) => ignoreKey(item.value, item.ruleId, item.before, item.after))
  )
  if (known.size === 0 && rules.size === 0 && ignored.size === 0) return keepAll

  return (paragraph, issues) =>
    issues.filter((issue) => {
      if (rules.has(issue.ruleId)) return false
      const place = placeOf(paragraph, issue)
      if (ignored.has(ignoreKey(place.text, issue.ruleId, place.before, place.after))) return false
      // Um trecho feito só de palavras conhecidas (um nome, uma palavra do dicionário).
      const parts = wordsOf(place.text)
      return !(parts.length > 0 && parts.every((part) => known.has(lower(part))))
    })
}

function ignoreKey(text: string, ruleId: string, before: string, after: string): string {
  return JSON.stringify([text, ruleId, before, after])
}

/** O que guardar para cada botão do quadrinho. */
export function exceptionFor(
  action: 'ignore' | 'word' | 'rule',
  paragraph: string,
  issue: GrammarIssue,
  language: Language
): GrammarExceptionInput {
  const place = placeOf(paragraph, issue)
  const base = { language, ruleId: '', before: '', after: '', label: '' }
  if (action === 'ignore') return { ...base, kind: 'ignore', value: place.text, ruleId: issue.ruleId, before: place.before, after: place.after }
  if (action === 'word') return { ...base, kind: 'word', value: place.text.trim() }
  return { ...base, kind: 'rule', value: issue.ruleId, label: issue.message }
}

/** Os textos da tela que dizem onde "não é erro" vale: no livro, ou nas quests e nos fragmentos. */
export function scopeWording(scope: GrammarScope) {
  const book = scope !== null
  return {
    dictionary: book ? 'Dicionário do livro' : 'Dicionário',
    listTitle: book ? 'O que não é erro neste livro' : 'O que não é erro nas quests e nos fragmentos',
    listNote: book
      ? 'Os nomes dos personagens (e apelidos) e dos lugares nunca são marcados. Tirar daqui faz o erro voltar a aparecer.'
      : 'Vale no Stories Board e no Commonplace. Cada livro tem a própria lista. Tirar daqui faz o erro voltar a aparecer.',
    listHint: book ? 'dicionário do livro, ignorados, regras desligadas' : 'dicionário, ignorados, regras desligadas',
    reviewHint: book ? 'o texto desta página, agora' : 'o que está escrito aqui, agora',
    wordHint: book ? 'Não é erro em nenhum lugar do livro' : 'Não é erro em nenhuma quest nem fragmento',
    ruleHint: book
      ? 'Nenhum erro deste tipo aparece neste livro'
      : 'Nenhum erro deste tipo aparece nas quests e nos fragmentos',
    /** O aviso depois de cada botão do quadrinho. */
    done(action: 'ignore' | 'word' | 'rule', value: string): string {
      if (action === 'ignore') return 'Ignorado aqui'
      if (action === 'word') return `“${value}” no dicionário ${book ? 'do livro' : 'das quests e dos fragmentos'}`
      return `Regra desligada ${book ? 'neste livro' : 'nas quests e nos fragmentos'}`
    }
  }
}

// ---------------------------------------------------------------------------
// A memória do livro aberto (ou do Stories Board e do Commonplace: scope null)
// ---------------------------------------------------------------------------

let current: { scope: GrammarScope; words: BookGrammarWords } | null = null
const listeners = new Set<() => void>()

function publish(next: typeof current) {
  current = next
  for (const listener of listeners) listener()
}

/** Lê de novo do livro (ao abrir uma folha: os nomes podem ter mudado). */
export async function loadGrammarWords(scope: GrammarScope): Promise<void> {
  const result = await window.inkbound.getGrammarWords(scope)
  if (result.status === 'ok') publish({ scope, words: { exceptions: result.exceptions, names: result.names } })
}

/** Guarda e já mostra. Devolve o que foi guardado (para Desfazer) ou a mensagem do problema. */
export async function addGrammarException(
  scope: GrammarScope,
  input: GrammarExceptionInput
): Promise<GrammarException | string> {
  const result = await window.inkbound.addGrammarException(scope, input)
  if (result.status !== 'ok') return result.message
  if (current && current.scope === scope) {
    const exceptions = current.words.exceptions.filter((item) => item.id !== result.exception.id)
    publish({ scope, words: { ...current.words, exceptions: [...exceptions, result.exception] } })
  } else {
    await loadGrammarWords(scope)
  }
  return result.exception
}

/** Tira da lista e já mostra o erro de novo. Devolve a mensagem do problema, se não deu. */
export async function removeGrammarException(scope: GrammarScope, id: string): Promise<string | null> {
  const result = await window.inkbound.removeGrammarException(scope, id)
  if (result.status !== 'removed') return result.message
  if (current && current.scope === scope) {
    publish({ scope, words: { ...current.words, exceptions: current.words.exceptions.filter((item) => item.id !== id) } })
  }
  return null
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** O que não é erro no livro aberto (null enquanto não leu). */
export function useGrammarWords(scope: GrammarScope): BookGrammarWords | null {
  return useSyncExternalStore(subscribe, () => (current && current.scope === scope ? current.words : null))
}
