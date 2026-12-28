import { describe, expect, it } from 'vitest'
import { cornerBranches, gardenBranches, growBranch, seededRandom, type Curve } from './plants'

const curve: Curve = [[0, 0], [10, 0], [20, 0], [30, 0]]

describe('as folhas do Commonplace (ajuste 42)', () => {
  it('o desenho é o mesmo toda vez', () => {
    expect(cornerBranches()).toEqual(cornerBranches())
    expect(gardenBranches()).toEqual(gardenBranches())
  })

  it('o sorteio fica entre 0 e 1', () => {
    const random = seededRandom(41)
    const values = Array.from({ length: 200 }, random)
    expect(values.every((value) => value > 0 && value < 1)).toBe(true)
  })

  it('um ramo tem as folhas pedidas e mais uma na ponta; azeitonas só quando pedidas', () => {
    const base = { curve, leaves: 12, from: 20, to: 10, colors: ['a', 'b'] }
    const plain = growBranch(seededRandom(1), base)
    expect(plain.leaves).toHaveLength(13)
    expect(plain.leaves.at(-1)).toMatchObject({ x: 30, y: 0, length: 10, color: 'a' })
    expect(plain.fruits).toEqual([])
    expect(growBranch(seededRandom(1), { ...base, fruitEvery: 6 }).fruits).toHaveLength(2)
  })
})
