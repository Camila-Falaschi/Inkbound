import { originKey, type GuildName } from '../../../../shared/guild'
import { searchKey } from '../../../../shared/search'

// Contas da lista da Guild (ajuste 43): filtros, busca e os grupos por origem.

/** 'free' = ainda sem personagem; 'used' = já é de alguém. */
export type UseFilter = 'free' | 'used'

export interface GuildFilter {
  use: UseFilter | null
  /** Uma origem; '' = sem origem; null = todas. */
  origin: string | null
  search: string
}

export const matchesUse = (name: GuildName, use: UseFilter | null) =>
  use === null || (use === 'used') === name.uses.length > 0

/** Está nesta origem? '' = não tem origem nenhuma. */
export function hasOrigin(name: GuildName, origin: string): boolean {
  if (origin === '') return !name.origins.some((item) => item.origin !== '')
  return name.origins.some((item) => originKey(item.origin) === originKey(origin))
}

/** As origens que existem na Guild, em ordem alfabética (sem a vazia). */
export function listOrigins(names: readonly GuildName[]): string[] {
  const byKey = new Map<string, string>()
  for (const { origin } of names.flatMap((name) => name.origins)) {
    if (origin !== '' && !byKey.has(originKey(origin))) byKey.set(originKey(origin), origin)
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

/** A busca olha tudo o que está escrito: nome, variações, origem, significado, observação e o livro. */
export function matchesSearch(name: GuildName, search: string): boolean {
  const wanted = searchKey(search.trim())
  if (wanted === '') return true
  const text = [
    name.name,
    ...name.variations,
    ...name.origins.flatMap((item) => [item.origin, item.meaning]),
    name.note,
    ...name.uses.flatMap((use) => [use.bookTitle, use.characterName])
  ]
  return text.some((piece) => searchKey(piece).includes(wanted))
}

export interface OriginGroup {
  /** '' = sem origem (o último grupo). */
  origin: string
  names: GuildName[]
}

/** As folhas da tela: uma por origem, com os nomes em ordem alfabética. Um nome com duas origens está nas duas. */
export function groupByOrigin(names: readonly GuildName[], filter: GuildFilter): OriginGroup[] {
  const shown = names
    .filter((name) => matchesUse(name, filter.use) && matchesSearch(name, filter.search))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  return [...listOrigins(names), '']
    .filter((origin) => filter.origin === null || originKey(filter.origin) === originKey(origin))
    .map((origin) => ({ origin, names: shown.filter((name) => hasOrigin(name, origin)) }))
    .filter((group) => group.names.length > 0)
}

/** A linha embaixo do nome: o significado nessa origem ou, sem ele, a observação. */
export function lineFor(name: GuildName, origin: string): string {
  const meanings = name.origins.filter((item) => originKey(item.origin) === originKey(origin) && item.meaning !== '')
  return meanings.map((item) => item.meaning).join('; ') || name.note
}

/** Sorteia um nome ainda não usado, diferente do atual (se todos já foram usados, qualquer um). */
export function drawName(names: readonly GuildName[], currentId: string | null, random = Math.random): GuildName | null {
  const others = names.filter((name) => name.id !== currentId)
  const free = others.filter((name) => name.uses.length === 0)
  const pool = free.length > 0 ? free : others
  return pool[Math.floor(random() * pool.length)] ?? null
}
