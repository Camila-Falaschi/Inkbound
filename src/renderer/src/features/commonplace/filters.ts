import type { Fragment, FragmentKind } from '../../../../shared/library-data'
import type { Route } from '../../navigation/routes'
import { KIND_PLURALS } from './kinds'

// Filtro do Commonplace: o tipo (botões em cima do mural). Ele mora na rota da tela, e
// não num estado do React: assim sobrevive à ida e à volta entre o mural e a leitura,
// que são telas diferentes. (O filtro por humor saiu no ajuste 4, em 2026-12-14.)

export interface CommonplaceFilters {
  /** Só fragmentos deste tipo; null = Tudo. */
  kind: FragmentKind | null
}

export function matchesFilters(fragment: Fragment, { kind }: CommonplaceFilters): boolean {
  return kind === null || fragment.kind === kind
}

/** A rota do mural com esse filtro (filtro vazio fica fora da rota). */
export function wallRoute({ kind }: CommonplaceFilters): Route {
  return { name: 'commonplace', ...(kind ? { kind } : {}) }
}

/** A rota da leitura com esse filtro. fragmentId: por onde começar (sem = o primeiro). */
export function readingRoute({ kind }: CommonplaceFilters, fragmentId?: string): Route {
  return {
    name: 'commonplace-reading',
    ...(kind ? { kind } : {}),
    ...(fragmentId ? { fragmentId } : {})
  }
}

/** O filtro em palavras, para a leitura: "citações", "tudo". */
export function filtersLabel({ kind }: CommonplaceFilters): string {
  return kind ? KIND_PLURALS[kind].toLowerCase() : 'tudo'
}
