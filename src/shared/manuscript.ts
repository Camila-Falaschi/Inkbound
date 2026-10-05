// Estrutura do manuscrito, usada pelos dois lados (telas e processo principal).

import type { Language } from './book'
import type { RichTextDoc } from './rich-text'

export type ItemKind = 'part' | 'chapter' | 'scene'

/** Um item da árvore ESTRUTURA, já com o título e as palavras de um idioma. */
export interface StructureNode {
  id: string
  kind: ItemKind
  /** Título no idioma pedido; '' quando ainda não tem. */
  title: string
  /**
   * Número para exibir: parte 1, 2... · capítulo 1, 2... contando o livro todo
   * (não recomeça a cada parte, como no design) · cena 1, 2... dentro do capítulo.
   */
  number: number
  /** Palavras no idioma pedido (capítulo e parte somam as cenas de dentro). */
  wordCount: number
  children: StructureNode[]
}

/** Resposta ao pedido da árvore ESTRUTURA de um livro. */
export type StructureResult =
  | {
      status: 'ok'
      /** Idioma dos títulos e palavras (por enquanto, o primeiro idioma do livro). */
      language: Language
      nodes: StructureNode[]
    }
  | { status: 'failed'; message: string }

/** Resposta ao pedido de criar uma parte, um capítulo ou uma cena. */
export type AddItemResult =
  | {
      status: 'added'
      itemId: string
      /** Cena para abrir em seguida: a cena nova, ou a primeira cena do capítulo novo. Parte: null. */
      sceneId: string | null
    }
  | { status: 'failed'; message: string }

/**
 * O que vai junto se um item for excluído, para a confirmação
 * ("Ele tem 2 cenas e 5.230 palavras"). As contas incluem o próprio item
 * e deixam de fora o que já estava na lixeira.
 */
export interface TrashSummary {
  chapters: number
  scenes: number
  /** Palavras por idioma, só dos idiomas com texto (lista vazia = nada escrito). */
  wordsByLanguage: { language: Language; words: number }[]
}

export type TrashSummaryResult = { status: 'ok'; summary: TrashSummary } | { status: 'failed'; message: string }

/** Resposta ao pedido de mandar um item para a lixeira. "deletedAt" serve para desfazer. */
export type TrashItemResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

/** Resposta ao pedido do texto de uma cena. doc null = a cena ainda não tem texto. */
export type SceneTextResult =
  | { status: 'ok'; language: Language; doc: RichTextDoc | null; wordCount: number }
  | { status: 'failed'; message: string }

/** Resposta de gravar o texto de uma cena, com as palavras contadas no processo principal. */
export type SaveSceneTextResult = { status: 'saved'; wordCount: number } | { status: 'failed'; message: string }

/** Resposta de renomear, mover e restaurar um item. */
export type StructureChangeResult = { status: 'done' } | { status: 'failed'; message: string }
