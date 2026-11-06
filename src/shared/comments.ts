// Comentários no texto do manuscrito, usados pelos dois lados (ver a migração 005).
//
// O comentário fica numa tabela; o trecho comentado fica marcado DENTRO do texto da
// cena (no formato do editor, como o negrito), com o id do comentário. Assim a marca
// acompanha o trecho quando o texto em volta muda. Cada idioma tem os seus: os textos
// em PT e EN são independentes.

import type { Language } from './book'

/** Tipos de comentário (design: CommentAdd.dc.html). "Referência" fica para o passo das Referências. */
export const COMMENT_KINDS = ['general', 'later', 'music', 'quote', 'research'] as const

export type CommentKind = (typeof COMMENT_KINDS)[number]

/** Um comentário, como as telas recebem. ("BookComment" para não confundir com o Comment do navegador.) */
export interface BookComment {
  id: string
  /** A cena (o texto) onde está o trecho comentado. */
  sceneId: string
  language: Language
  kind: CommentKind
  /** O que foi escrito no comentário. */
  body: string
  /** O trecho comentado, como estava ao comentar (para a lista de comentários). */
  quote: string
  createdAt: string
  updatedAt: string
  /** Preenchido = resolvido (o destaque some do texto; o comentário fica guardado). */
  resolvedAt: string | null
}

/** O que a tela manda para criar um comentário. */
export interface NewCommentInput {
  kind: CommentKind
  body: string
  quote: string
}

/** O que a tela manda para mudar um comentário. */
export interface CommentEditInput {
  kind: CommentKind
  body: string
}

export type CommentListResult = { status: 'ok'; comments: BookComment[] } | { status: 'failed'; message: string }

/** Onde um trecho comentado começa no texto salvo da cena. */
export interface CommentPlace {
  /** O parágrafo: 1 = o primeiro (a mesma conta dos números do lado a lado). */
  paragraph: number
  /** Quantas letras do texto vêm antes do trecho (para ordenar os comentários de uma cena). */
  offset: number
}

/** Um comentário na tela "Comentários" do livro: com o lugar dele no texto. */
export interface BookCommentEntry extends BookComment {
  /** null = o trecho não está mais no texto (foi apagado depois do comentário). */
  place: CommentPlace | null
}

export type BookCommentsResult = { status: 'ok'; comments: BookCommentEntry[] } | { status: 'failed'; message: string }

export type SaveCommentResult = { status: 'saved'; comment: BookComment } | { status: 'failed'; message: string }

/** Resposta ao excluir um comentário. deletedAt: a data da exclusão, para o Desfazer. */
export type TrashCommentResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

export type RestoreCommentResult = { status: 'restored' } | { status: 'failed'; message: string }
