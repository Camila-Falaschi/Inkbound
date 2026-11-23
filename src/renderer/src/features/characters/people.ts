import { compareCharacters, type BookCharacter } from '../../../../shared/characters'
import { matchesSearch } from '../../lib/search'

// A lista de personagens: a inicial e a cor do círculo, a busca e os dois grupos.
// Funções puras: recebem os personagens já carregados.

/** A letra do círculo: a primeira do nome, maiúscula; "?" enquanto não há nome. */
export function initialOf(name: string): string {
  const first = Array.from(name.trim())[0]
  return first ? first.toLocaleUpperCase('pt-BR') : '?'
}

/** Quantas cores de círculo existem (tokens --color-avatar-1 a 5). */
export const AVATAR_COLORS = 5

/** A cor do círculo (1 a 5), sempre a mesma para o mesmo personagem: sai do id. */
export function avatarColor(id: string): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 9973
  return (hash % AVATAR_COLORS) + 1
}

/** Os personagens com a busca no nome, no papel ou na linha curta (sem maiúsculas nem acentos). */
export function filterCharacters(characters: BookCharacter[], search: string): BookCharacter[] {
  if (search.trim() === '') return characters
  return characters.filter(
    (character) =>
      matchesSearch(character.name, search) ||
      matchesSearch(character.role, search) ||
      matchesSearch(character.summary, search)
  )
}

/** Os dois grupos da lista, cada um por nome (ver compareCharacters). */
export function groupCharacters(characters: BookCharacter[]): { main: BookCharacter[]; others: BookCharacter[] } {
  const sorted = [...characters].sort(compareCharacters)
  return {
    main: sorted.filter((character) => character.main),
    others: sorted.filter((character) => !character.main)
  }
}
