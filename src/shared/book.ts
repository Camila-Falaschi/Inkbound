// Definições do livro usadas pelos dois lados (telas e processo principal).

/** Cores da capa tipográfica (tela Novo livro). O nome é o que fica salvo. */
export const COVER_COLORS = ['clay', 'green', 'night', 'ochre', 'paper'] as const
export type CoverColor = (typeof COVER_COLORS)[number]

/** Idiomas em que um livro pode ser escrito. */
export const LANGUAGES = ['pt-BR', 'en-US'] as const
export type Language = (typeof LANGUAGES)[number]
