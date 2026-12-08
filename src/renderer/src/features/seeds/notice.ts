import { MAX_PREMISE_LENGTH, type SeedSize } from '../../../../shared/library-data'

// O aviso de uma quest no quadro de veludo (V5, design: QuestBoard.dc.html).

/**
 * O selo de cera de cada tamanho (HANDOFF: "size by seal colour"): a cor do selo e a
 * do nome do tamanho escrito no aviso. Quest sem tamanho ("ainda não sei") não tem selo.
 * As cores são fixas nos dois temas: o aviso é um papel creme, como uma capa de livro.
 */
export const SEALS: Record<SeedSize, { seal: string; ink: string }> = {
  flash: { seal: '#2F6B66', ink: '#2F6B66' },
  short: { seal: '#B88A3A', ink: '#8E6420' }, // o dourado do selo fica claro demais como texto
  novella: { seal: '#4B3F8A', ink: '#4B3F8A' },
  book: { seal: '#8E2B2B', ink: '#8E2B2B' }
}

/** Como o aviso está preso no veludo: alfinete dourado ou prateado, fita ou clipe. */
export type Fastener = 'gold-pin' | 'silver-pin' | 'tape' | 'clip'

const FASTENERS: readonly Fastener[] = ['gold-pin', 'silver-pin', 'tape', 'clip']

/**
 * O prendedor de cada quest, escolhido a partir do id (como a inclinação, em tiltFor):
 * cada aviso fica sempre preso do mesmo jeito, e o quadro não "mexe" a cada vez que abre.
 */
export function fastenerFor(id: string): Fastener {
  let hash = 7
  for (const char of id) hash = (hash * 33 + char.charCodeAt(0)) % 104729
  return FASTENERS[hash % FASTENERS.length]!
}

/**
 * O contador de letras da ideia: normal até 80% do limite, "perto" a partir de 80%
 * (âmbar) e "passou" acima do limite (uma ideia antiga e longa: precisa encurtar).
 */
export function counterLevel(length: number): 'normal' | 'near' | 'over' {
  if (length > MAX_PREMISE_LENGTH) return 'over'
  return length >= MAX_PREMISE_LENGTH * 0.8 ? 'near' : 'normal'
}
