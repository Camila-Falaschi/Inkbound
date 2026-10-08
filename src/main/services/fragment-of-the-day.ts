import type { FragmentOfTheDay } from '../settings'

// O fragmento do dia, mostrado na estante ("Do seu Commonplace").
// Fica guardado nas configurações com a data: abrir o app de novo no mesmo dia
// mostra o mesmo fragmento. Funções puras: recebem o dia e o sorteio de fora,
// para os testes não dependerem do relógio nem do acaso.

/** O dia do calendário no relógio do computador: "2026-10-08" (muda à meia-noite). */
export function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

interface ChooseOptions {
  /** "Outro →": sorteia outro mesmo que o guardado ainda valha. */
  another?: boolean
  /** Sorteio entre 0 (inclusive) e 1 (exclusive); nos testes, um valor fixo. */
  random?: () => number
}

/**
 * Escolhe o fragmento do dia entre os ids dados (os fragmentos fora da lixeira).
 * - O guardado continua se for de hoje e ainda existir (e não for pedido "Outro").
 * - Senão, sorteia um. Havendo mais de um, nunca repete o guardado: no dia seguinte
 *   não aparece o mesmo de ontem, e "Outro" sempre muda.
 * Devolve null quando não há fragmentos.
 */
export function chooseFragmentOfTheDay(
  fragmentIds: readonly string[],
  saved: FragmentOfTheDay | null,
  today: string,
  { another = false, random = Math.random }: ChooseOptions = {}
): string | null {
  if (fragmentIds.length === 0) return null
  if (!another && saved?.date === today && fragmentIds.includes(saved.fragmentId)) return saved.fragmentId

  const others = fragmentIds.filter((id) => id !== saved?.fragmentId)
  const candidates = others.length > 0 ? others : fragmentIds
  return candidates[Math.floor(random() * candidates.length)] ?? candidates[0]!
}
