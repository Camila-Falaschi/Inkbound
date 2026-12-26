import { TOPIC, type RichTextNode } from '../../../../shared/rich-text'

// Funções puras para um trecho selecionado no Brainstorm ao lado do manuscrito:
// o texto dele para o Commonplace e o trecho pronto para entrar no manuscrito.
// Não falam com o editor nem com o disco (os testes ficam em selection.test.ts).

/**
 * Um trecho do editor no formato do ProseMirror (Slice.toJSON): os pedaços e
 * quantos níveis ficam "abertos" no começo e no fim (um trecho que começa no meio
 * de um parágrafo tem openStart 1: ele se junta ao parágrafo onde entrar).
 */
export interface SliceJSON {
  content?: RichTextNode[]
  openStart?: number
  openEnd?: number
}

/**
 * O texto de um fragmento a partir de um trecho selecionado (já como texto, um
 * parágrafo por linha): espaços repetidos viram um só, as linhas não começam
 * nem terminam com espaço, e no máximo uma linha vazia entre parágrafos.
 */
export function fragmentTextFrom(selected: string): string {
  return selected
    .split('\n')
    .map((line) => line.replace(/[^\S\n]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Prepara um trecho do Brainstorm para entrar no manuscrito: tira a formatação que
 * o manuscrito não conhece (ex.: a marca "usado no Cap. N", que só o Brainstorm
 * vai ter), e o título de um tema vira um parágrafo. Parágrafos e quebras de linha são os
 * mesmos nos dois. Não muda o original.
 */
export function sliceForManuscript(slice: SliceJSON, allowedMarks: readonly string[]): SliceJSON {
  const allowed = new Set(allowedMarks)

  function clean(node: RichTextNode): RichTextNode {
    const copy: RichTextNode = { ...node, type: node.type === TOPIC ? 'paragraph' : node.type }
    if (node.marks) {
      const marks = node.marks.filter((mark) => allowed.has(mark.type))
      if (marks.length > 0) copy.marks = marks
      else delete copy.marks
    }
    if (node.content) copy.content = node.content.map(clean)
    return copy
  }

  return { ...slice, ...(slice.content ? { content: slice.content.map(clean) } : {}) }
}
