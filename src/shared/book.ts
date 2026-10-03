// Definições do livro usadas pelos dois lados (telas e processo principal).

/** Cores da capa tipográfica (tela Novo livro). O nome é o que fica salvo. */
export const COVER_COLORS = ['clay', 'green', 'night', 'ochre', 'paper'] as const
export type CoverColor = (typeof COVER_COLORS)[number]

/** Idiomas em que um livro pode ser escrito. */
export const LANGUAGES = ['pt-BR', 'en-US'] as const
export type Language = (typeof LANGUAGES)[number]

/** O que a pessoa informa ao criar ou editar um livro. */
export interface BookInfo {
  title: string
  author: string // '' quando não informado
  genre: string
  languages: Language[]
  coverColor: CoverColor
}

/** Um livro salvo: as informações mais as datas (ISO 8601, UTC). */
export interface Book extends BookInfo {
  createdAt: string
  updatedAt: string
}

/** Mensagens de erro por campo do formulário (só os campos com problema aparecem). */
export type BookInfoErrors = Partial<Record<keyof BookInfo, string>>

/** Resposta ao pedido de criar um livro. */
export type CreateBookResult =
  | { status: 'created'; book: Book; folderName: string }
  | { status: 'invalid'; errors: BookInfoErrors } // dados do formulário com problema
  | { status: 'failed'; message: string } // não foi possível gravar no disco
