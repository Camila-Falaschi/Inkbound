import type { FragmentKind } from '../../../../shared/library-data'

// Nomes dos tipos de fragmento na interface.

/** No cartão e no campo de captura: "Frase", "Citação"... */
export const KIND_LABELS: Record<FragmentKind, string> = {
  phrase: 'Frase',
  quote: 'Citação',
  word: 'Palavra',
  music: 'Música'
}

/** Nos filtros do mural e no aviso de filtro vazio: "Frases", "Citações"... */
export const KIND_PLURALS: Record<FragmentKind, string> = {
  phrase: 'Frases',
  quote: 'Citações',
  word: 'Palavras',
  music: 'Músicas'
}

/** Filtro do mural: um tipo, ou "all" (Tudo). */
export type KindFilter = FragmentKind | 'all'
