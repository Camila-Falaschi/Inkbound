import { describe, expect, it } from 'vitest'
import { commentRanges } from './ranges'

describe('trechos comentados', () => {
  it('pedaços seguidos do mesmo comentário viram um trecho só', () => {
    expect(
      commentRanges([
        { from: 1, to: 5, commentIds: [] },
        { from: 5, to: 9, commentIds: ['a'] },
        { from: 9, to: 14, commentIds: ['a'] }, // ex.: a parte em negrito do mesmo trecho
        { from: 14, to: 20, commentIds: [] }
      ])
    ).toEqual([{ commentId: 'a', from: 5, to: 14 }])
  })

  it('passa de um parágrafo para outro (sem texto no meio)', () => {
    expect(
      commentRanges([
        { from: 1, to: 10, commentIds: ['a'] },
        { from: 12, to: 20, commentIds: ['a'] }
      ])
    ).toEqual([{ commentId: 'a', from: 1, to: 20 }])
  })

  it('comentários sobrepostos: cada um com o seu trecho', () => {
    expect(
      commentRanges([
        { from: 1, to: 5, commentIds: ['a'] },
        { from: 5, to: 9, commentIds: ['a', 'b'] },
        { from: 9, to: 12, commentIds: ['b'] }
      ])
    ).toEqual([
      { commentId: 'a', from: 1, to: 9 },
      { commentId: 'b', from: 5, to: 12 }
    ])
  })

  it('o mesmo comentário em dois lugares separados vira dois trechos', () => {
    expect(
      commentRanges([
        { from: 1, to: 5, commentIds: ['a'] },
        { from: 5, to: 9, commentIds: [] },
        { from: 9, to: 12, commentIds: ['a'] }
      ])
    ).toEqual([
      { commentId: 'a', from: 1, to: 5 },
      { commentId: 'a', from: 9, to: 12 }
    ])
  })
})
