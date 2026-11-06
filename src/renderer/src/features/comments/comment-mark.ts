import { Fragment, Slice, type MarkType, type Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import { Mark, mergeAttributes, type Editor } from '@tiptap/react'
import type { CommentKind } from '../../../../shared/comments'
import { commentRanges, type CommentedPiece, type CommentRange } from './ranges'
import './comment-mark.css'

// A marca do comentário no texto do manuscrito (ver shared/comments.ts).
//
// Ela fica DENTRO do texto, como o negrito: no JSON do editor, cada pedaço do trecho
// comentado leva { type: 'comment', attrs: { commentId } }. Por isso acompanha o
// trecho quando o texto em volta muda. Vários comentários podem se sobrepor.
//
// O destaque colorido não faz parte do texto: é desenhado por cima (uma "decoração"
// do ProseMirror), na cor do tipo, só para os comentários abertos deste texto.
// Resolvido, excluído ou de outro texto: a marca fica, mas sem destaque.
//
// Colar: a cópia de um trecho comentado vai SEM a marca (senão o mesmo comentário
// ficaria em dois lugares). Recortar e colar no mesmo texto, ou arrastar o trecho,
// leva a marca junto (é o mesmo trecho mudando de lugar).

export const COMMENT_MARK = 'comment'

/** O que a tela sabe de um comentário deste texto; undefined = não é deste texto (ou foi excluído). */
export type CommentLookup = (commentId: string) => { kind: CommentKind; resolved: boolean } | undefined

interface CommentMarkOptions {
  lookup: CommentLookup
}

const highlightsKey = new PluginKey<DecorationSet>('commentHighlights')

export const CommentMark = Mark.create<CommentMarkOptions>({
  name: COMMENT_MARK,
  // Escrever logo na borda do trecho não aumenta o trecho comentado.
  inclusive: false,
  // Um trecho pode ter mais de um comentário.
  excludes: '',

  addOptions() {
    return { lookup: () => undefined }
  },

  addAttributes() {
    return {
      commentId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-comment-id'),
        renderHTML: (attributes) => ({ 'data-comment-id': attributes['commentId'] as string })
      }
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-comment-id]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0]
  },

  addProseMirrorPlugins() {
    const lookup: CommentLookup = (id) => this.options.lookup(id)
    const type = this.type
    return [
      new Plugin<DecorationSet>({
        key: highlightsKey,
        state: {
          init: (_, state) => highlights(state.doc, lookup),
          apply: (tr, old) => (tr.docChanged || tr.getMeta(highlightsKey) ? highlights(tr.doc, lookup) : old)
        },
        props: {
          decorations: (state) => highlightsKey.getState(state),
          transformPasted: (slice, view) => keepOwnComments(slice, view, type, lookup)
        }
      })
    ]
  }
})

/** Os trechos comentados de um documento, na ordem. */
export function commentRangesIn(doc: ProseMirrorNode): CommentRange[] {
  const pieces: CommentedPiece[] = []
  doc.descendants((node, pos) => {
    if (!node.isText) return
    const commentIds = node.marks
      .filter((mark) => mark.type.name === COMMENT_MARK)
      .map((mark) => mark.attrs['commentId'] as string)
    pieces.push({ from: pos, to: pos + node.nodeSize, commentIds })
  })
  return commentRanges(pieces)
}

/** Marca o trecho com o comentário (vai para o texto, e o salvamento automático grava). */
export function markComment(editor: Editor, from: number, to: number, commentId: string): void {
  const type = editor.schema.marks[COMMENT_MARK]
  if (!type || editor.isDestroyed) return
  editor.view.dispatch(editor.state.tr.addMark(from, to, type.create({ commentId })))
}

/** Redesenha os destaques (ex.: um comentário foi resolvido). Não muda o texto. */
export function refreshCommentHighlights(editor: Editor): void {
  if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(highlightsKey, true))
}

function highlights(doc: ProseMirrorNode, lookup: CommentLookup): DecorationSet {
  const decorations = commentRangesIn(doc).flatMap((range) => {
    const comment = lookup(range.commentId)
    if (!comment || comment.resolved) return []
    return [
      Decoration.inline(range.from, range.to, {
        class: `ink-comment ink-comment-${comment.kind}`,
        'data-open-comment': range.commentId
      })
    ]
  })
  return DecorationSet.create(doc, decorations)
}

// Ao colar: fica só a marca de comentário que é deste texto e ainda não está nele
// (recortar e colar). A de uma cópia (o trecho original continua no texto) ou a de
// outro texto sai. Arrastando dentro do mesmo texto, o trecho só muda de lugar.
function keepOwnComments(slice: Slice, view: EditorView, type: MarkType, lookup: CommentLookup): Slice {
  if (view.dragging?.move) return slice
  const present = new Set<string>()
  view.state.doc.descendants((node) => {
    for (const mark of node.marks) if (mark.type === type) present.add(mark.attrs['commentId'] as string)
  })
  const keep = (id: string) => lookup(id) !== undefined && !present.has(id)

  function clean(fragment: Fragment): Fragment {
    const nodes: ProseMirrorNode[] = []
    fragment.forEach((node) => {
      if (node.isText) {
        nodes.push(node.mark(node.marks.filter((mark) => mark.type !== type || keep(mark.attrs['commentId'] as string))))
      } else {
        nodes.push(node.copy(clean(node.content)))
      }
    })
    return Fragment.fromArray(nodes)
  }
  return new Slice(clean(slice.content), slice.openStart, slice.openEnd)
}
