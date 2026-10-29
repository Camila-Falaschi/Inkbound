import type { SeedSize } from '../../../../shared/library-data'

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
