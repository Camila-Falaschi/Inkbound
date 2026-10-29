import { describe, expect, it } from 'vitest'
import { drawSeed } from './draw'

const strong = { id: 'forte', pull: 3 }
const light = { id: 'leve', pull: 1 }
const medium = { id: 'media', pull: 2 }
const board = [strong, light, medium] // total de peso: 6

describe('sortear uma seed', () => {
  it('cada seed ocupa um pedaço do tamanho do pull', () => {
    // [0–3) forte, [3–4) leve, [4–6) média
    expect(drawSeed(board, null, () => 0)).toBe('forte')
    expect(drawSeed(board, null, () => 2.9 / 6)).toBe('forte')
    expect(drawSeed(board, null, () => 3.5 / 6)).toBe('leve')
    expect(drawSeed(board, null, () => 4 / 6)).toBe('media')
    expect(drawSeed(board, null, () => 0.9999)).toBe('media')
  })

  it('a forte sai 3 vezes mais que a leve (em sorteios espalhados por igual)', () => {
    const counts: Record<string, number> = { forte: 0, leve: 0, media: 0 }
    const steps = 600
    for (let step = 0; step < steps; step++) {
      const id = drawSeed(board, null, () => (step + 0.5) / steps)
      if (id) counts[id] = (counts[id] ?? 0) + 1
    }
    expect(counts).toEqual({ forte: 300, leve: 100, media: 200 })
  })

  it('nunca repete a sorteada da vez anterior', () => {
    for (const value of [0, 0.3, 0.6, 0.99]) {
      expect(drawSeed(board, 'forte', () => value)).not.toBe('forte')
    }
  })

  it('com uma seed só, é sempre ela; com o quadro vazio, nenhuma', () => {
    expect(drawSeed([light], 'leve', () => 0.5)).toBe('leve')
    expect(drawSeed([], null)).toBeNull()
  })
})
