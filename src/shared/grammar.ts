import type { Language } from './book'

// O corretor gramatical (etapa G; ver ROADMAP "Corretor gramatical"), usado pelos dois lados.
//
// Quem corrige é a LanguageTool, rodando neste computador (em D:\Inkbound\Corretor, fora
// do app). O main liga a LanguageTool quando a primeira revisão chega e conversa com ela
// por uma porta que só o próprio computador enxerga (127.0.0.1). Nada sai do computador.

/** Como o corretor está agora. */
export type GrammarState =
  /** A pasta do corretor não tem o Java ou a LanguageTool. */
  | 'not-installed'
  /** Instalado, mas desligado: liga na primeira revisão. */
  | 'stopped'
  /** Ligando (leva alguns segundos). */
  | 'starting'
  | 'ready'
  /** Não ligou (o motivo vai em message). Tenta de novo na próxima revisão. */
  | 'failed'

export interface GrammarStatus {
  state: GrammarState
  /** A pasta onde o corretor fica (para mostrar onde instalar). */
  dir: string
  /** O motivo, quando state = 'failed'. */
  message?: string
}

/** O tipo do problema: ortografia (palavra desconhecida) ou o resto (gramática, pontuação, estilo). */
export type GrammarIssueKind = 'spelling' | 'grammar'

/** Um problema achado num texto. A posição conta caracteres do texto mandado (como o JavaScript). */
export interface GrammarIssue {
  offset: number
  length: number
  kind: GrammarIssueKind
  /** A explicação, no idioma do texto ("Possível erro de concordância verbal."). */
  message: string
  /** As sugestões de troca, das melhores para as piores (no máximo 5). */
  replacements: string[]
  /** A regra que achou ("CRASE_CONFUSION"), para "Desligar esta regra" (G3). */
  ruleId: string
}

export type GrammarCheckResult =
  | { status: 'ok'; issues: GrammarIssue[] }
  /** O corretor não está instalado: nada a revisar. */
  | { status: 'not-installed' }
  | { status: 'failed'; message: string }

/** O maior texto aceito numa revisão (um parágrafo enorme ainda cabe com folga). */
export const MAX_GRAMMAR_TEXT = 50_000

/**
 * Os idiomas do livro com os códigos da LanguageTool. O italiano é só "it" (ela aceita
 * também "it-IT", mas responde com "it": conferido no corretor instalado em 2026-12-21).
 */
export const GRAMMAR_LANGUAGE: Record<Language, string> = { 'pt-BR': 'pt-BR', 'en-US': 'en-US', 'it-IT': 'it' }

// --- O que não é erro (G3) ---------------------------------------------------------------
//
// Guardado dentro do livro (migração 019), cada um num idioma:
// - 'ignore': "Ignorar" um erro SÓ naquele lugar: o trecho, a regra e um pedacinho do
//   texto antes e depois (GRAMMAR_CONTEXT letras). O mesmo erro em outra frase continua.
// - 'word': uma palavra do dicionário do livro (não é erro em lugar nenhum do livro).
// - 'rule': uma regra desligada no livro (nenhum erro dela aparece).
// Os nomes dos personagens (e apelidos) e dos lugares nunca são erro: vêm do livro, sozinhos.

export const GRAMMAR_EXCEPTION_KINDS = ['ignore', 'word', 'rule'] as const
export type GrammarExceptionKind = (typeof GRAMMAR_EXCEPTION_KINDS)[number]

/** Quantas letras antes e depois do trecho marcam "aquele lugar" num "Ignorar". */
export const GRAMMAR_CONTEXT = 24

export interface GrammarExceptionInput {
  kind: GrammarExceptionKind
  language: Language
  /** ignore: o trecho marcado; word: a palavra; rule: o id da regra. */
  value: string
  /** ignore: a regra que marcou o trecho (nos outros, vazio). */
  ruleId: string
  /** ignore: o texto logo antes e logo depois do trecho, no mesmo parágrafo. */
  before: string
  after: string
  /** rule: a explicação do erro, para a lista mostrar o que foi desligado. */
  label: string
}

export interface GrammarException extends GrammarExceptionInput {
  id: string
  createdAt: string
}

/**
 * De quem é a lista do que não é erro: a pasta de um livro, ou null = a do Stories Board e
 * do Commonplace (ajuste 25), que não são de nenhum livro e não têm nomes.
 */
export type GrammarScope = string | null

/** O que o livro diz que não é erro: as exceções guardadas e os nomes. */
export interface BookGrammarWords {
  exceptions: GrammarException[]
  /** Os nomes dos personagens, apelidos e lugares (fora da lixeira). */
  names: string[]
}

export type GrammarWordsResult = ({ status: 'ok' } & BookGrammarWords) | { status: 'failed'; message: string }

export type AddGrammarExceptionResult = { status: 'ok'; exception: GrammarException } | { status: 'failed'; message: string }

export type RemoveGrammarExceptionResult = { status: 'removed' } | { status: 'failed'; message: string }
