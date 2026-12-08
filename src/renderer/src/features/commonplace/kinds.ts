import type { FragmentKind } from '../../../../shared/library-data'

// Nomes dos tipos de fragmento na interface.

/**
 * No cartão e no campo de captura: "Frase", "Citação"... Mora em src/shared/labels.ts
 * (a cópia legível do backup também usa); aqui só repassamos, com o nome de sempre.
 */
export { FRAGMENT_KIND_LABELS as KIND_LABELS } from '../../../../shared/labels'

/** Nos filtros do mural e no aviso de filtro vazio: "Frases", "Citações"... */
export const KIND_PLURALS: Record<FragmentKind, string> = {
  phrase: 'Frases',
  quote: 'Citações',
  word: 'Palavras',
  music: 'Músicas'
}
