// Funções puras dos comentários no texto (testes em ranges.test.ts).
// A marca em si (e o destaque na tela) fica em comment-mark.ts.

/** Um pedaço de texto do documento, na ordem, com os comentários marcados nele. */
export interface CommentedPiece {
  from: number
  to: number
  commentIds: string[]
}

/** O trecho de um comentário: do começo do primeiro pedaço ao fim do último. */
export interface CommentRange {
  commentId: string
  from: number
  to: number
}

/**
 * Junta os pedaços em trechos, um por comentário marcado. Pedaços seguidos com o
 * mesmo comentário viram um trecho só, mesmo passando de um parágrafo para outro;
 * um pedaço sem aquele comentário separa os trechos (o mesmo comentário pode ficar
 * em dois lugares, ex.: depois de colar). Comentários podem se sobrepor.
 */
export function commentRanges(pieces: CommentedPiece[]): CommentRange[] {
  const ranges: CommentRange[] = []
  const open = new Map<string, CommentRange>() // o trecho de cada comentário que ainda pode crescer
  for (const piece of pieces) {
    // Quem não continua neste pedaço fecha o trecho.
    for (const id of [...open.keys()]) if (!piece.commentIds.includes(id)) open.delete(id)
    for (const id of piece.commentIds) {
      const current = open.get(id)
      if (current) {
        current.to = piece.to
      } else {
        const range = { commentId: id, from: piece.from, to: piece.to }
        ranges.push(range)
        open.set(id, range)
      }
    }
  }
  return ranges
}
