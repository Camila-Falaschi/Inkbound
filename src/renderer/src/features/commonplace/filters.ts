import type { Fragment, FragmentKind, Tag } from '../../../../shared/library-data'
import { matchesSearch, searchKey } from '../../lib/search'
import type { Route } from '../../navigation/routes'
import { KIND_LABELS, KIND_PLURALS } from './kinds'

// Filtro do Commonplace: a tag escolhida (ajuste 42; antes era o tipo). Ela mora na rota da
// tela, e não num estado do React: assim sobrevive à ida e à volta (Alt+←).
// A busca vale para o mural inteiro, sem olhar a tag escolhida.

/** Os fragmentos que ainda não têm nenhuma tag. */
export const UNTAGGED = 'none'

/** O número de uma tag, "Sem tag" ou null (Tudo). */
export type TagFilter = number | typeof UNTAGGED | null

export function matchesTag(fragment: Pick<Fragment, 'tagIds'>, filter: TagFilter): boolean {
  if (filter === null) return true
  return filter === UNTAGGED ? fragment.tagIds.length === 0 : fragment.tagIds.includes(filter)
}

/**
 * O fragmento bate com a busca: no título, no texto, na fonte, no significado ou no nome de uma
 * tag dele. O nome de um tipo ("citações", "palavra") acha também todos os desse tipo.
 */
export function matchesQuery(fragment: Fragment, query: string, tags: readonly Tag[]): boolean {
  const names = tags.filter((tag) => fragment.tagIds.includes(tag.id)).map((tag) => tag.name)
  if ([fragment.title, fragment.text, fragment.source, fragment.meaning, ...names].some((field) => matchesSearch(field, query))) {
    return true
  }
  return isKindName(fragment.kind, query)
}

function isKindName(kind: FragmentKind, query: string): boolean {
  const key = searchKey(query.trim())
  return key === searchKey(KIND_LABELS[kind]) || key === searchKey(KIND_PLURALS[kind])
}

/** O que aparece no mural: com uma busca escrita, ela; senão, a tag. */
export function visibleFragments(
  fragments: readonly Fragment[],
  filter: TagFilter,
  query: string,
  tags: readonly Tag[]
): Fragment[] {
  return query.trim() === ''
    ? fragments.filter((fragment) => matchesTag(fragment, filter))
    : fragments.filter((fragment) => matchesQuery(fragment, query, tags))
}

/** A rota do mural com essa tag (Tudo fica fora). fragmentId: o fragmento aberto grande. */
export function wallRoute(filter: TagFilter, fragmentId?: string): Route {
  return { name: 'commonplace', ...(filter !== null ? { tag: filter } : {}), ...(fragmentId ? { fragmentId } : {}) }
}

/** O filtro em palavras, para o fragmento aberto: "tudo", "Poemas", "busca “mapa”". */
export function filterLabel(filter: TagFilter, query: string, tags: readonly Tag[]): string {
  if (query.trim() !== '') return `busca “${query.trim()}”`
  if (filter === null) return 'tudo'
  if (filter === UNTAGGED) return 'sem tag'
  return tags.find((tag) => tag.id === filter)?.name ?? 'tudo'
}

/** O rótulo em cima do cartão: as tags dele; sem nenhuma, o tipo ("Frase"). */
export function fragmentLabel(fragment: Pick<Fragment, 'kind' | 'tagIds'>, tags: readonly Tag[]): string {
  const names = tags.filter((tag) => fragment.tagIds.includes(tag.id)).map((tag) => tag.name)
  return names.length > 0 ? names.join(' · ') : KIND_LABELS[fragment.kind]
}

export type FragmentLook = 'word' | 'poem' | 'line' | 'plain'

/**
 * O jeito do texto: palavra enorme em itálico; poema em itálico (o que está numa tag chamada
 * "Poema" ou "Poemas"); frase curta e solta em letra maior; o resto, texto corrido.
 */
export function fragmentLook(fragment: Fragment, tags: readonly Tag[]): FragmentLook {
  if (fragment.kind === 'word') return 'word'
  const poem = tags.some((tag) => /^poemas?$/.test(searchKey(tag.name)) && fragment.tagIds.includes(tag.id))
  if (poem) return 'poem'
  const short = fragment.text.length < 90 && !fragment.text.includes('\n')
  return short && fragment.title === '' && fragment.kind !== 'music' ? 'line' : 'plain'
}
