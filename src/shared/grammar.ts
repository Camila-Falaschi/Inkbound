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

/** Os idiomas do livro com os códigos da LanguageTool (os mesmos). */
export const GRAMMAR_LANGUAGE: Record<Language, string> = { 'pt-BR': 'pt-BR', 'en-US': 'en-US' }
