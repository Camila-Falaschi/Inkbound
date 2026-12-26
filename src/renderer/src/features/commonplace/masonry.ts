// O mural do Commonplace em colunas sem buracos (ajuste 17, 2026-12-17). Antes era uma
// grade em linhas: cada linha tinha a altura do cartão mais alto, e os curtos deixavam um
// buraco embaixo. Agora cada cartão entra na coluna mais curta, de cima para baixo.
//
// Aqui ficam só as contas, sem React nem página (por isso dá para testar sem abrir o app).
// Quem mede os cartões e põe cada um no lugar é o useMasonryWall.

/** As medidas do mural (em pixels): as mesmas da grade de antes. */
export const WALL_GAP = 18
export const MIN_COLUMN_WIDTH = 240
export const MAX_COLUMNS = 3

// Meio pixel de folga: uma largura como 515,9 px não pode perder uma coluna por arredondamento.
const SLACK = 0.5

/** Quantas colunas cabem na largura: até `max` (3 no Commonplace), cada uma com pelo menos 240 px (pelo menos uma). */
export function columnCount(width: number, max = MAX_COLUMNS): number {
  const fit = Math.floor((width + WALL_GAP + SLACK) / (MIN_COLUMN_WIDTH + WALL_GAP))
  return Math.min(max, Math.max(1, fit))
}

/** A largura de cada coluna, com o espaço de 18 px entre elas. */
export function columnWidth(width: number, columns: number): number {
  return (width - (columns - 1) * WALL_GAP) / columns
}

/**
 * Em que coluna fica cada cartão (pela ordem do mural: os mais novos primeiro). Cada um
 * vai para a coluna mais curta até ali; empate: a mais à esquerda. Assim os primeiros
 * ficam lado a lado no alto, como antes.
 */
export function assignColumns(heights: readonly number[], columns: number): number[] {
  const bottoms = new Array<number>(columns).fill(0)
  return heights.map((height) => {
    const column = bottoms.indexOf(Math.min(...bottoms))
    bottoms[column] = (bottoms[column] ?? 0) + height + WALL_GAP
    return column
  })
}

export interface Stacked {
  /** A distância do alto do mural até cada cartão, na ordem dada. */
  tops: number[]
  /** A altura do mural: a da coluna mais alta. */
  height: number
}

/**
 * Empilha os cartões nas colunas dadas, na ordem do mural. As colunas não mudam aqui:
 * um cartão que cresce (selecionado, em edição) só empurra os de baixo na coluna dele.
 */
export function stackColumns(heights: readonly number[], assignment: readonly number[], columns: number): Stacked {
  const bottoms = new Array<number>(columns).fill(0)
  const tops = heights.map((height, index) => {
    const column = Math.min(columns - 1, Math.max(0, assignment[index] ?? 0))
    const top = bottoms[column] ?? 0
    bottoms[column] = top + height + WALL_GAP
    return top
  })
  // Sem o espaço depois do último cartão de cada coluna.
  const height = Math.max(0, ...bottoms.map((bottom) => (bottom > 0 ? bottom - WALL_GAP : 0)))
  return { tops, height }
}
