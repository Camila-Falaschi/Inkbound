// Estrutura do manuscrito, usada pelos dois lados (telas e processo principal).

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
