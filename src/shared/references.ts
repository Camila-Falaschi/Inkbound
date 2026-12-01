// Referências do manuscrito, usadas pelos dois lados (etapas R1 e R2).
//
// Uma referência é um link dentro do texto de uma cena (num idioma): o trecho leva a
// outro capítulo ou cena. Ela fica guardada no próprio texto, como uma marca
// { type: 'reference', attrs: { referenceId, targetId } } (ver
// renderer/src/features/references/reference-mark.ts); não há tabela no banco.

/** Uma referência do livro, como a aba Referências mostra. */
export interface BookReference {
  referenceId: string
  /** O capítulo ou cena para onde leva. */
  targetId: string
  /** Onde está o trecho: a cena, o capítulo dela e o parágrafo (1 = o primeiro, contando os vazios). */
  sceneId: string
  chapterId: string
  chapterNumber: number
  chapterTitle: string
  paragraph: number
  /** O trecho ligado (até 200 letras). */
  quote: string
}

export type BookReferencesResult = { status: 'ok'; references: BookReference[] } | { status: 'failed'; message: string }
