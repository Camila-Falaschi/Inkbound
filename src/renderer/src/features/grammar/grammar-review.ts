import type { Language } from '../../../../shared/book'
import { MAX_GRAMMAR_TEXT, type GrammarIssue } from '../../../../shared/grammar'
import { batchParagraphs, splitBatchIssues } from './grammar-marks'

// As revisões já feitas e os pedidos ao corretor. Serve às folhas do manuscrito
// (useGrammar) e aos campos do Stories Board e do Commonplace (useFieldGrammar).

/** Espera depois da última tecla antes de revisar (para não revisar no meio da palavra). */
export const PAUSE_MS = 1200
/** Tamanho de cada pedido ao corretor: vários parágrafos juntos, com folga sob o máximo. */
const BATCH_MAX = Math.floor(MAX_GRAMMAR_TEXT * 0.6)
/** Quantos parágrafos revisados ficam guardados por idioma (os mais antigos saem). */
const CACHE_LIMIT = 5000

// Os parágrafos já revisados, pelo texto, em cada idioma. Ficam enquanto o app está
// aberto: voltar a um capítulo já revisado mostra os sublinhados na hora.
const caches = new Map<Language, Map<string, GrammarIssue[]>>()

function cacheOf(language: Language): Map<string, GrammarIssue[]> {
  let cache = caches.get(language)
  if (!cache) {
    cache = new Map()
    caches.set(language, cache)
  }
  return cache
}

function remember(cache: Map<string, GrammarIssue[]>, text: string, issues: GrammarIssue[]) {
  cache.delete(text) // volta para o fim da fila
  cache.set(text, issues)
  if (cache.size > CACHE_LIMIT) {
    for (const old of [...cache.keys()].slice(0, cache.size - CACHE_LIMIT)) cache.delete(old)
  }
}

/** Os problemas de um parágrafo já revisado; undefined = ainda não revisado. */
export function reviewedIssues(language: Language, text: string): GrammarIssue[] | undefined {
  return cacheOf(language).get(text)
}

/** Dos textos dados, os que falta revisar (sem repetir, sem os vazios). */
export function pendingTexts(language: Language, texts: string[]): string[] {
  const cache = cacheOf(language)
  return [...new Set(texts)].filter((text) => text.trim() !== '' && !cache.has(text))
}

/**
 * Revisa os parágrafos dados e guarda o resultado. Chama "step" depois de cada pedido,
 * para redesenhar; se "step" devolver false (a tela fechou), para. Devolve a mensagem do
 * problema, ou null.
 */
export async function reviewTexts(language: Language, texts: string[], step: () => boolean): Promise<string | null> {
  const cache = cacheOf(language)
  for (const batch of batchParagraphs(texts, BATCH_MAX)) {
    const result = await window.inkbound.checkGrammar(batch.text, language)
    if (result.status !== 'ok') {
      return result.status === 'not-installed' ? 'O corretor não está instalado.' : result.message
    }
    for (const [text, issues] of splitBatchIssues(batch, result.issues)) remember(cache, text, issues)
    if (!step()) return null
  }
  return null
}
