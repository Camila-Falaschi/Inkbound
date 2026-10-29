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
export type StructureResult = { status: 'ok'; nodes: StructureNode[] } | { status: 'failed'; message: string }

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

/** Uma exclusão na lixeira do livro (tela Lixeira): o item excluído e o que foi junto com ele. */
export interface TrashEntry {
  id: string
  kind: ItemKind
  /** Título no idioma pedido ('' = sem título). */
  title: string
  /** Onde estava: o item "pai" (ativo), ou null se estava solto no livro. */
  parentId: string | null
  /** Quando foi excluído. É também o que o Desfazer/Restaurar precisa. */
  deletedAt: string
  summary: TrashSummary
  /** Primeiras palavras do texto, no idioma pedido ('' se não houver). */
  snippet: string
}

export type TrashListResult = { status: 'ok'; entries: TrashEntry[] } | { status: 'failed'; message: string }

/** Resposta ao pedido de mandar um item para a lixeira. "deletedAt" serve para desfazer. */
export type TrashItemResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

/** Resposta ao pedido do texto de uma cena. doc null = a cena ainda não tem texto. */
export type SceneTextResult =
  | { status: 'ok'; doc: RichTextDoc | null; wordCount: number }
  | { status: 'failed'; message: string }

/** Por que uma versão foi guardada: sozinha (a cada hora de escrita), com nome, ou antes de restaurar. */
export type VersionReason = 'auto' | 'named' | 'before-restore'

/** Uma versão guardada do texto de uma cena num idioma (sem o texto em si). */
export interface VersionInfo {
  id: number
  /** Nome dado pela pessoa ('' = sem nome). */
  name: string
  reason: VersionReason
  /** Quando o texto estava assim. */
  createdAt: string
  wordCount: number
}

/** O histórico de um texto: como ele está agora e as versões guardadas, a mais recente primeiro. */
export interface SceneHistory {
  /** O texto atual; null se a cena ainda não tem texto neste idioma. */
  current: { wordCount: number; updatedAt: string } | null
  versions: VersionInfo[]
}

export type SceneHistoryResult = { status: 'ok'; history: SceneHistory } | { status: 'failed'; message: string }

/** O texto de uma versão guardada. */
export type SceneVersionResult = { status: 'ok'; doc: RichTextDoc } | { status: 'failed'; message: string }

/** Resposta de gravar o texto de uma cena, com as palavras contadas no processo principal. */
export type SaveSceneTextResult = { status: 'saved'; wordCount: number } | { status: 'failed'; message: string }

/** Resposta ao pedido do Brainstorm do livro. doc null = ainda vazio. */
export type BrainstormResult =
  | { status: 'ok'; doc: RichTextDoc | null; wordCount: number }
  | { status: 'failed'; message: string }

/** Resposta ao salvar o Brainstorm. */
export type SaveBrainstormResult = { status: 'saved'; wordCount: number } | { status: 'failed'; message: string }

/** Resposta de renomear, mover e restaurar um item. */
export type StructureChangeResult = { status: 'done' } | { status: 'failed'; message: string }
