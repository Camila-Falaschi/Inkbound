import { describe, expect, it } from 'vitest'
import { assignColumns, columnCount, columnWidth, stackColumns } from './masonry'

describe('mural em colunas (ajuste 17)', () => {
  it('até 3 colunas, cada uma com pelo menos 240 px; pelo menos uma', () => {
    expect(columnCount(1300)).toBe(3)
    expect(columnCount(3 * 240 + 2 * 18)).toBe(3)
    expect(columnCount(3 * 240 + 2 * 18 - 1)).toBe(2)
    expect(columnCount(2 * 240 + 18 - 0.4)).toBe(2) // meio pixel de folga
    expect(columnCount(400)).toBe(1)
    expect(columnCount(100)).toBe(1)
    expect(columnWidth(1296, 3)).toBe(420)
  })

  it('o limite de colunas pode ser outro (as Notas usam 4)', () => {
    expect(columnCount(1300, 4)).toBe(4)
    expect(columnCount(3000, 4)).toBe(4)
    expect(columnCount(600, 4)).toBe(2)
  })

  it('o espaço e a largura mínima podem ser outros (o Commonplace desde o ajuste 42)', () => {
    expect(columnCount(686, 3, 26, 330)).toBe(2)
    expect(columnCount(685, 3, 26, 330)).toBe(1)
    expect(columnWidth(686, 2, 26)).toBe(330)
    expect(stackColumns([100, 50], assignColumns([100, 50], 1, 26), 1, 26)).toEqual({ tops: [0, 126], height: 176 })
  })

  it('cada cartão vai para a coluna mais curta; os primeiros ficam lado a lado no alto', () => {
    // 3 colunas: os três primeiros na primeira fileira; o 4º vai para baixo do mais curto (o 2º).
    expect(assignColumns([200, 90, 140, 100, 100], 3)).toEqual([0, 1, 2, 1, 2])
  })

  it('empilha sem buracos: cada cartão logo abaixo do anterior da mesma coluna', () => {
    const heights = [200, 90, 140, 100]
    const assignment = assignColumns(heights, 3)
    expect(stackColumns(heights, assignment, 3)).toEqual({ tops: [0, 0, 0, 90 + 18], height: 208 })
  })

  it('um cartão que cresce só empurra os de baixo na coluna dele (as colunas ficam)', () => {
    const assignment = [0, 1, 2, 1, 2]
    const before = stackColumns([200, 90, 140, 100, 100], assignment, 3)
    const after = stackColumns([200, 300, 140, 100, 100], assignment, 3) // o 2º abriu para editar
    expect(after.tops[3]).toBe(300 + 18) // o de baixo dele desceu
    expect(after.tops[4]).toBe(before.tops[4]) // o da outra coluna ficou
    expect(after.tops[0]).toBe(0)
  })

  it('mural vazio: altura 0', () => {
    expect(stackColumns([], [], 3)).toEqual({ tops: [], height: 0 })
  })
})
