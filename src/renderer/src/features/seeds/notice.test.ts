import { describe, expect, it } from 'vitest'
import { fastenerFor } from './notice'

describe('prendedor do aviso', () => {
  it('é sempre o mesmo para a mesma quest', () => {
    for (const id of ['a', '6f1e8c9a-2b7d-4c1e-9a0f-1d2e3f4a5b6c', '']) {
      expect(fastenerFor(id)).toBe(fastenerFor(id))
    }
  })

  it('o quadro usa os quatro jeitos (alfinetes, fita e clipe)', () => {
    const used = new Set(Array.from({ length: 40 }, (_, index) => fastenerFor(`seed-${index}`)))
    expect([...used].sort()).toEqual(['clip', 'gold-pin', 'silver-pin', 'tape'])
  })
})
