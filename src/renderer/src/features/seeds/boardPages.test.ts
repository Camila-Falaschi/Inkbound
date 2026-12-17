import { describe, expect, it } from 'vitest'
import { fitGrid, pageCount, pageOf, pageRange } from './boardPages'

const space = { noticeHeight: 214, minColumn: 200, rowGap: 46, columnGap: 34 }

describe('o quadro em páginas', () => {
  it('cabem as colunas de pelo menos 200 px e as fileiras inteiras', () => {
    // 5 colunas: 5 × 200 + 4 × 34 = 1136 ≤ 1190; a 6ª precisaria de 1370.
    // 1 fileira: 2 × 214 + 46 = 474 não cabe em 460.
    expect(fitGrid({ ...space, width: 1190, height: 460 })).toEqual({ columns: 5, rows: 1 })
    expect(fitGrid({ ...space, width: 1190, height: 474 })).toEqual({ columns: 5, rows: 2 })
    // Um arredondamento do navegador (473,9 px) não perde a fileira.
    expect(fitGrid({ ...space, width: 1190, height: 473.9 })).toEqual({ columns: 5, rows: 2 })
  })

  it('num espaço pequeno demais ainda mostra um aviso', () => {
    expect(fitGrid({ ...space, width: 120, height: 90 })).toEqual({ columns: 1, rows: 1 })
  })

  it('o aviso tracejado conta como mais um item, na última página', () => {
    expect(pageCount(0, 10)).toBe(1) // só o tracejado
    expect(pageCount(9, 10)).toBe(1) // 9 avisos + o tracejado = 10
    expect(pageCount(10, 10)).toBe(2) // o tracejado vai sozinho para a página 2
    expect(pageCount(23, 10)).toBe(3)
  })

  it('cada item tem a sua página, e cada página o seu pedaço da lista', () => {
    expect([pageOf(0, 10), pageOf(9, 10), pageOf(10, 10), pageOf(23, 10)]).toEqual([0, 0, 1, 2])
    expect(pageOf(-1, 10)).toBe(0) // quest que não está no quadro: a primeira página
    expect(pageRange(0, 10)).toEqual({ start: 0, end: 10 })
    expect(pageRange(2, 10)).toEqual({ start: 20, end: 30 })
  })
})
