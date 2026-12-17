// O quadro em páginas (ajuste 3, etapa 3, 2026-12-16): em vez de um quadro que rola sem
// fim, cada página mostra só os avisos que cabem na janela. Aqui ficam as contas, sem
// React (por isso dá para testar sem abrir o app): quantas colunas e fileiras cabem, e em
// que página fica cada aviso. O aviso tracejado "Pregar uma quest nova" é o último item.

/** O espaço livre para os avisos e as medidas deles (tudo em pixels, vindo do CSS). */
export interface GridSpace {
  width: number
  height: number
  /** A altura fixa de cada aviso. */
  noticeHeight: number
  /** A largura mínima de uma coluna. */
  minColumn: number
  rowGap: number
  columnGap: number
}

export interface BoardGrid {
  columns: number
  rows: number
}

// Meio pixel de folga: medidas como 637,9 px não podem perder uma fileira por arredondamento.
const SLACK = 0.5

/** Quantas colunas e fileiras de avisos cabem no espaço (pelo menos uma de cada). */
export function fitGrid(space: GridSpace): BoardGrid {
  const columns = Math.floor((space.width + space.columnGap + SLACK) / (space.minColumn + space.columnGap))
  const rows = Math.floor((space.height + space.rowGap + SLACK) / (space.noticeHeight + space.rowGap))
  return { columns: Math.max(1, columns), rows: Math.max(1, rows) }
}

/** Quantas páginas tem o quadro: os avisos e, no fim, o aviso tracejado (sempre pelo menos uma). */
export function pageCount(seedCount: number, perPage: number): number {
  return Math.max(1, Math.ceil((seedCount + 1) / perPage))
}

/** A página (contando do 0) do item na posição "index" (o tracejado é a posição seedCount). */
export function pageOf(index: number, perPage: number): number {
  return Math.floor(Math.max(0, index) / perPage)
}

/** Os itens da página: do "start" até antes do "end". */
export function pageRange(page: number, perPage: number): { start: number; end: number } {
  return { start: page * perPage, end: (page + 1) * perPage }
}
