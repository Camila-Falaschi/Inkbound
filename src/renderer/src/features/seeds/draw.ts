import type { Seed } from '../../../../shared/library-data'

/**
 * "Sortear uma quest": escolhe um papel do quadro ao acaso, com mais chance para quem
 * puxa mais. O peso de cada seed é o próprio pull: uma forte (3) tem 3 vezes a chance
 * de uma leve (1). Havendo mais de uma, nunca repete a sorteada da vez anterior.
 * Devolve o id sorteado, ou null com o quadro vazio.
 *
 * random: sorteio entre 0 (inclusive) e 1 (exclusive); nos testes, um valor fixo.
 */
export function drawSeed(
  seeds: readonly Pick<Seed, 'id' | 'pull'>[],
  previousId: string | null,
  random: () => number = Math.random
): string | null {
  if (seeds.length === 0) return null
  const others = seeds.filter((seed) => seed.id !== previousId)
  const candidates = others.length > 0 ? others : seeds

  // Cada seed ocupa um "pedaço" da reta do tamanho do pull; o sorteio cai num ponto dela.
  //   ex.: pulls 3, 1, 2 → [0–3) primeira, [3–4) segunda, [4–6) terceira
  const total = candidates.reduce((sum, seed) => sum + seed.pull, 0)
  let point = random() * total
  for (const seed of candidates) {
    point -= seed.pull
    if (point < 0) return seed.id
  }
  return candidates[candidates.length - 1]!.id
}
