import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Mark, mergeAttributes, type Editor } from '@tiptap/react'
import './reference-mark.css'

// A marca da referência no texto do manuscrito (etapa R1): um trecho que leva a outro
// capítulo ou cena do livro.
//
// Como o comentário, ela fica DENTRO do texto (no JSON do editor, cada pedaço do trecho
// leva { type: 'reference', attrs: { referenceId, targetId } }) e acompanha o trecho
// quando o texto em volta muda. O destino (targetId: o id de um capítulo ou cena) vai
// junto na marca: não há tabela no banco. Um trecho tem no máximo uma referência.
// Ao contrário do comentário, copiar e colar leva a referência junto (é um link).

export const REFERENCE_MARK = 'reference'

export const ReferenceMark = Mark.create({
  name: REFERENCE_MARK,
  // Escrever logo na borda do trecho não aumenta o link.
  inclusive: false,

  addAttributes() {
    return {
      referenceId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-reference-id'),
        renderHTML: (attributes) => ({ 'data-reference-id': attributes['referenceId'] as string })
      },
      targetId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-reference-target'),
        renderHTML: (attributes) => ({ 'data-reference-target': attributes['targetId'] as string })
      }
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-reference-id]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { class: 'ink-reference' }), 0]
  }
})

/** Uma referência no texto: de onde a onde vai o trecho e para onde ele leva. */
export interface ReferenceRange {
  referenceId: string
  targetId: string
  from: number
  to: number
}

/** As referências de um documento, na ordem (pedaços seguidos da mesma referência viram um trecho só). */
export function referenceRangesIn(doc: ProseMirrorNode): ReferenceRange[] {
  const ranges: ReferenceRange[] = []
  doc.descendants((node, pos) => {
    if (!node.isText) return
    const mark = node.marks.find((item) => item.type.name === REFERENCE_MARK)
    if (!mark) return
    const referenceId = mark.attrs['referenceId'] as string
    const targetId = mark.attrs['targetId'] as string
    const last = ranges[ranges.length - 1]
    // Continua a anterior se for a mesma referência (o trecho pode atravessar negrito,
    // um comentário, um parágrafo...).
    if (last && last.referenceId === referenceId) last.to = pos + node.nodeSize
    else ranges.push({ referenceId, targetId, from: pos, to: pos + node.nodeSize })
  })
  return ranges
}

/** Liga o trecho a um destino (vai para o texto, e o salvamento automático grava). */
export function markReference(editor: Editor, from: number, to: number, referenceId: string, targetId: string): void {
  const type = editor.schema.marks[REFERENCE_MARK]
  if (!type || editor.isDestroyed) return
  editor.view.dispatch(editor.state.tr.addMark(from, to, type.create({ referenceId, targetId })))
}

/** Tira o link do trecho (o texto fica). */
export function unmarkReference(editor: Editor, range: ReferenceRange): void {
  const type = editor.schema.marks[REFERENCE_MARK]
  if (!type || editor.isDestroyed) return
  editor.view.dispatch(editor.state.tr.removeMark(range.from, range.to, type))
}
