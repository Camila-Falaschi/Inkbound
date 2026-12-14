import { describe, expect, it } from 'vitest'
import { drawSeed } from './draw'

const board = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

describe('sortear uma seed', () => {
  it('cada seed ocupa um pedaço igual', () => {
    // [0–1/3) a, [1/3–2/3) b, [2/3–1) c
    expect(drawSeed(board, null, () => 0)).toBe('a')
    expect(drawSeed(board, null, () => 0.33)).toBe('a')
    expect(drawSeed(board, null, () => 0.34)).toBe('b')
    expect(drawSeed(board, null, () => 0.9999)).toBe('c')
  })

  it('todas saem o mesmo tanto (em sorteios espalhados por igual)', () => {
    const counts: Record<string, number> = { a: 0, b: 0, c: 0 }
    const steps = 600
    for (let step = 0; step < steps; step++) {
      const id = drawSeed(board, null, () => (step + 0.5) / steps)
      if (id) counts[id] = (counts[id] ?? 0) + 1
    }
    expect(counts).toEqual({ a: 200, b: 200, c: 200 })
  })

  it('nunca repete a sorteada da vez anterior', () => {
    for (const value of [0, 0.3, 0.6, 0.99]) {
      expect(drawSeed(board, 'a', () => value)).not.toBe('a')
    }
  })

  it('com uma seed só, é sempre ela; com o quadro vazio, nenhuma', () => {
    expect(drawSeed([{ id: 'a' }], 'a', () => 0.5)).toBe('a')
    expect(drawSeed([], null)).toBeNull()
  })
})
