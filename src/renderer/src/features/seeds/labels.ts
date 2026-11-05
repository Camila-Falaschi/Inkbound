import type { Seed, SeedSize } from '../../../../shared/library-data'

// Nomes das Story Seeds na interface.

/** Tamanhos: no papel aparecem em maiúsculas ("CONTO"). */
export const SIZE_LABELS: Record<SeedSize, string> = {
  flash: 'Flash',
  short: 'Conto',
  novella: 'Novela',
  book: 'Pode virar livro'
}

/** O pull em palavras (para quem usa leitor de tela, e ao lado das bolinhas no formulário). */
export function pullLabel(pull: number): string {
  return pull >= 3 ? 'forte' : pull === 2 ? 'médio' : 'leve'
}

/** Quantas letras da ideia fazem as vezes de nome, quando a seed não tem título. */
const NAME_LENGTH = 48

/**
 * O nome de uma seed numa linha (ex.: no caminho da tela do conto): o título, ou as
 * primeiras palavras da ideia ("Um faroleiro recebe cartas endereçadas…").
 */
export function seedName(seed: Pick<Seed, 'title' | 'premise'>): string {
  if (seed.title) return seed.title
  const premise = seed.premise.replace(/\s+/g, ' ').trim()
  if (premise.length <= NAME_LENGTH) return premise
  const cut = premise.slice(0, NAME_LENGTH)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > NAME_LENGTH / 2 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:—-]+$/, '')}…`
}
