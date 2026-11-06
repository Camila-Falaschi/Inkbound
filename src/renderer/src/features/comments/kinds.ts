import type { CommentKind } from '../../../../shared/comments'

// Nomes dos tipos de comentário na interface. As cores ficam em tokens.css
// (--color-comment-...), e a classe de cada uma em comment-mark.css.

export const COMMENT_KIND_LABELS: Record<CommentKind, string> = {
  general: 'Geral',
  later: 'Melhorar depois',
  music: 'Música',
  quote: 'Citação',
  research: 'Pesquisa'
}

/** A cor do tipo, para bolinhas e bordas (var(--color-comment-...)). */
export function commentKindColor(kind: CommentKind): string {
  return `var(--color-comment-${kind})`
}
