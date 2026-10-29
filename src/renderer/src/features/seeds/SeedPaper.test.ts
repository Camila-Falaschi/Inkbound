import { describe, expect, it } from 'vitest'
import { tiltFor } from './SeedPaper'

describe('inclinação dos papéis', () => {
  it('fica entre -1,6° e 1,6° e é sempre a mesma para a mesma seed', () => {
    const ids = ['a', 'b3f0c2', '6f1e8c9a-2b7d-4c1e-9a0f-1d2e3f4a5b6c', 'zzzzzz', '']
    for (const id of ids) {
      const tilt = tiltFor(id)
      expect(tilt).toBeGreaterThanOrEqual(-1.6)
      expect(tilt).toBeLessThanOrEqual(1.6)
      expect(tiltFor(id)).toBe(tilt)
    }
  })

  it('seeds diferentes costumam ficar com inclinações diferentes', () => {
    const tilts = new Set(Array.from({ length: 40 }, (_, index) => tiltFor(`seed-${index}`)))
    expect(tilts.size).toBeGreaterThan(5)
  })
})
