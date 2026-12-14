import type { Seed } from '../../../../shared/library-data'

/**
 * "Sortear uma quest": escolhe um papel do quadro ao acaso, todos com a mesma chance
 * (antes do ajuste 4, quem puxava mais tinha mais chance; o pull saiu do app).
 * Havendo mais de uma, nunca repete a sorteada da vez anterior.
 * Devolve o id sorteado, ou null com o quadro vazio.
 *
 * random: sorteio entre 0 (inclusive) e 1 (exclusive); nos testes, um valor fixo.
 */
export function drawSeed(
  seeds: readonly Pick<Seed, 'id'>[],
  previousId: string | null,
  random: () => number = Math.random
): string | null {
  if (seeds.length === 0) return null
  const others = seeds.filter((seed) => seed.id !== previousId)
  const candidates = others.length > 0 ? others : seeds
  // Cada uma ocupa um pedaço igual da reta de 0 a 1 (o Math.min guarda contra um 1 exato).
  const index = Math.min(Math.floor(random() * candidates.length), candidates.length - 1)
  return candidates[index]!.id
}
