import type { Fragment, FragmentKind } from '../../../../shared/library-data'
import type { Route } from '../../navigation/routes'
import { KIND_PLURALS } from './kinds'

// Filtros do Commonplace: o tipo (botões em cima do mural) e o humor (seção HUMORES
// da sidebar). Eles moram na rota da tela, e não num estado do React: assim
// sobrevivem à ida e à volta entre o mural e a leitura, que são telas diferentes.

export interface CommonplaceFilters {
  /** Só fragmentos deste tipo; null = Tudo. */
  kind: FragmentKind | null
  /** Só fragmentos com este humor; null = todos os humores. */
  mood: string | null
}

export function matchesFilters(fragment: Fragment, { kind, mood }: CommonplaceFilters): boolean {
  return (kind === null || fragment.kind === kind) && (mood === null || fragment.moods.includes(mood))
}

/** A rota do mural com esses filtros (filtro vazio fica fora da rota). */
export function wallRoute({ kind, mood }: CommonplaceFilters): Route {
  return { name: 'commonplace', ...(kind ? { kind } : {}), ...(mood ? { mood } : {}) }
}

/** A rota da leitura com esses filtros. fragmentId: por onde começar (sem = o primeiro). */
export function readingRoute({ kind, mood }: CommonplaceFilters, fragmentId?: string): Route {
  return {
    name: 'commonplace-reading',
    ...(kind ? { kind } : {}),
    ...(mood ? { mood } : {}),
    ...(fragmentId ? { fragmentId } : {})
  }
}

/** Os filtros em palavras, para a leitura: "citações · mar", "todos os humores". */
export function filtersLabel({ kind, mood }: CommonplaceFilters): string {
  return [kind ? KIND_PLURALS[kind].toLowerCase() : null, mood ?? 'todos os humores']
    .filter((part) => part !== null)
    .join(' · ')
}
