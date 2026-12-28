// As folhas do Commonplace (ajuste 42): as contas de cada ramo, sem React (testes em
// plants.test.ts). O sorteio tem sempre a mesma semente: o desenho é igual toda vez.

export type Point = readonly [number, number]
/** Uma curva do SVG: começo, dois pontos que puxam a curva, e fim. */
export type Curve = readonly [Point, Point, Point, Point]

export interface Leaf {
  x: number
  y: number
  angle: number
  length: number
  color: string
}

export interface Branch {
  curve: Curve
  stem: string
  stemWidth: number
  /** Largura das folhas (1 = estreita como a da oliveira). */
  leafWidth: number
  leaves: Leaf[]
  /** Azeitonas douradas: de onde saem, no ramo, e onde ficam. */
  fruits: { from: Point; at: Point }[]
}

export interface BranchOptions {
  curve: Curve
  leaves: number
  /** Comprimento das folhas, do começo ao fim do ramo. */
  from: number
  to: number
  colors: readonly string[]
  leafWidth?: number
  /** Quanto as folhas abrem, em graus. */
  spread?: number
  /** Uma azeitona a cada tantas folhas (0 = nenhuma). */
  fruitEvery?: number
  stem?: string
  stemWidth?: number
}

// As cores vêm dos tokens (tokens.css), com valores próprios no tema escuro.
export const NAVY = ['var(--plant-navy-1)', 'var(--plant-navy-2)', 'var(--plant-navy-3)', 'var(--plant-navy-4)']
export const SOFT = ['var(--plant-soft-1)', 'var(--plant-soft-2)', 'var(--plant-soft-3)']
export const GREEN = ['var(--plant-green-1)', 'var(--plant-green-2)', 'var(--plant-green-3)']
export const STEM = 'var(--plant-stem)'
export const SOFT_STEM = 'var(--plant-stem-soft)'
export const GREEN_STEM = 'var(--plant-stem-green)'

/** Um sorteio que se repete: a mesma semente dá sempre os mesmos números (entre 0 e 1). */
export function seededRandom(seed: number): () => number {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

const DEGREES = 180 / Math.PI

function pointAt(curve: Curve, t: number): Point {
  const u = 1 - t
  const axis = (k: 0 | 1) =>
    u * u * u * curve[0][k] + 3 * u * u * t * curve[1][k] + 3 * u * t * t * curve[2][k] + t * t * t * curve[3][k]
  return [axis(0), axis(1)]
}

/** Um ramo: folhas dos dois lados, menores para a ponta, e uma na ponta. */
export function growBranch(random: () => number, options: BranchOptions): Branch {
  const { curve, colors, from, to, leafWidth = 1, spread = 44, fruitEvery = 0 } = options
  const leaves: Leaf[] = []
  const fruits: Branch['fruits'] = []
  let direction = 0
  for (let index = 0; index < options.leaves; index++) {
    const t = 0.03 + (index / options.leaves) * 0.95
    const [x, y] = pointAt(curve, t)
    const [nextX, nextY] = pointAt(curve, Math.min(1, t + 0.01))
    direction = Math.atan2(nextY - y, nextX - x) * DEGREES
    const side = index % 2 ? 1 : -1
    const length = (from + (to - from) * t) * (0.85 + random() * 0.3)
    const angle = direction + side * (spread + random() * 14 - 7)
    leaves.push({ x, y, angle, length, color: colors[Math.floor(random() * colors.length)] ?? colors[0]! })
    if (fruitEvery > 0 && index % fruitEvery === fruitEvery - 2) {
      const away = (direction - side * 62) / DEGREES
      fruits.push({ from: [x, y], at: [x + Math.cos(away) * 15, y + Math.sin(away) * 15] })
    }
  }
  const [endX, endY] = curve[3]
  leaves.push({ x: endX, y: endY, angle: direction, length: to, color: colors[0]! })
  return { curve, stem: options.stem ?? STEM, stemWidth: options.stemWidth ?? 1.8, leafWidth, leaves, fruits }
}

/** O contorno de uma folha deitada, da base (0, 0) à ponta (length, 0). */
export function leafPath(length: number, width: number): string {
  const n = (value: number) => Number(value.toFixed(1))
  const l = length
  return `M0 0C${n(l * 0.25)} ${n(-l * 0.17 * width)} ${n(l * 0.72)} ${n(-l * 0.15 * width)} ${n(l)} 0C${n(l * 0.7)} ${n(l * 0.13 * width)} ${n(l * 0.25)} ${n(l * 0.15 * width)} 0 0Z`
}

const softLook = { stem: SOFT_STEM, stemWidth: 1.3 }

/** Os ramos que caem do canto de cima (desenho de 560 × 236): os claros atrás, os outros na frente. */
export function cornerBranches(): { back: Branch[]; front: Branch[] } {
  const random = seededRandom(41)
  const back = [
    growBranch(random, { curve: [[330, -12], [322, 40], [296, 90], [304, 158]], leaves: 13, from: 30, to: 16, colors: SOFT, leafWidth: 2.6, spread: 66, ...softLook }),
    growBranch(random, { curve: [[250, -12], [246, 20], [226, 52], [232, 92]], leaves: 8, from: 26, to: 15, colors: SOFT, leafWidth: 2.6, spread: 66, ...softLook }),
    growBranch(random, { curve: [[566, 96], [524, 120], [496, 142], [484, 182]], leaves: 9, from: 36, to: 18, colors: SOFT, leafWidth: 1.5, ...softLook })
  ]
  const front = [
    growBranch(random, { curve: [[450, -12], [430, 40], [384, 76], [372, 140]], leaves: 13, from: 42, to: 20, colors: GREEN, leafWidth: 1.25, spread: 50, stem: GREEN_STEM }),
    growBranch(random, { curve: [[566, 10], [500, 30], [432, 82], [392, 190]], leaves: 22, from: 54, to: 24, colors: NAVY, spread: 42, fruitEvery: 6 })
  ]
  return { back, front }
}

/** Um ramo que sobe do pé da página: x, altura e para onde pende. */
const rising = (foot: number, x: number, height: number, lean: number): Curve => [
  [x, foot],
  [x + lean * 0.1, foot - height * 0.42],
  [x + lean * 0.48, foot - height * 0.77],
  [x + lean, foot - height]
]

/** O jardim no pé da página (desenho de 1356 × 250): mais alto nas pontas, baixo no meio. */
export function gardenBranches(): { back: Branch[]; front: Branch[] } {
  const random = seededRandom(77)
  const back = Array.from({ length: 13 }, (_, index) => {
    const x = 20 + index * 108 + random() * 40
    const height = (56 + (Math.abs(x - 640) / 680) * 92) * (0.8 + random() * 0.4)
    const round = index % 2 === 1
    const curve = rising(262, x, height, (random() - 0.5) * 70)
    return growBranch(random, { curve, leaves: 9, from: 34, to: 17, colors: SOFT, leafWidth: round ? 2.4 : 1.3, spread: round ? 62 : 44, ...softLook })
  })
  const front = Array.from({ length: 14 }, (_, index) => {
    const left = index < 7
    const x = (left ? 10 + index * 58 : 930 + (index - 7) * 68) + random() * 26
    const fromEdge = left ? index : 13 - index
    const height = (166 - fromEdge * 17) * (0.8 + random() * 0.35)
    const curve = rising(262, x, height, (left ? 1 : -1) * (12 + random() * 46))
    const green = index % 3 === 1
    return growBranch(random, {
      curve, leaves: 12, from: 48 - fromEdge * 3, to: 20, colors: green ? GREEN : NAVY, leafWidth: green ? 1.4 : 1.05,
      spread: green ? 52 : 42, fruitEvery: index % 4 === 2 ? 6 : 0, ...(green ? { stem: GREEN_STEM } : {})
    })
  })
  return { back, front }
}

/** As folhas do vaso, ao lado do gato (o vaso começa em y = 196). */
export function potBranches(): Branch[] {
  const random = seededRandom(23)
  const grow = (x: number, height: number, lean: number, options: Omit<BranchOptions, 'curve' | 'leaves' | 'from' | 'to'>) =>
    growBranch(random, { curve: rising(196, x, height, lean), leaves: 8, from: 30, to: 17, ...options })
  return [
    grow(38, 92, -26, { colors: SOFT, leafWidth: 1.9, stem: SOFT_STEM }),
    grow(42, 128, 20, { colors: GREEN, leafWidth: 1.7, spread: 52, stem: GREEN_STEM }),
    grow(39, 142, -8, { colors: NAVY, leafWidth: 1.5 }),
    grow(36, 72, -36, { colors: NAVY, leafWidth: 1.5 })
  ]
}
