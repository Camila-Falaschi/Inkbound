// Personagens do livro, usados pelos dois lados (ver a migração 006).
//
// Um personagem é do livro e vale para os dois idiomas (como o Brainstorm, não tem
// versão em português e em inglês). As "informações básicas" são campos livres
// ("Idade: 24", "Magia: fogo"), criados por ela, na ordem da ficha.

/** Uma informação básica: o nome do campo e o que está escrito nele. */
export interface CharacterField {
  label: string
  value: string
}

/** Um personagem, como as telas recebem. ("BookCharacter" para não confundir com "caractere".) */
export interface BookCharacter {
  id: string
  /** Pode estar vazio (a tela mostra "Sem nome"). */
  name: string
  /** O papel: "Protagonista", "Irmão da Luna". */
  role: string
  /** Uma linha: "Também chamada de Lu pelo irmão." */
  summary: string
  /** true = principal; false = secundário. */
  main: boolean
  fields: CharacterField[]
  notes: string
  createdAt: string
  updatedAt: string
}

/** O que a ficha manda para salvar (o personagem inteiro, como está na tela). */
export interface CharacterInput {
  name: string
  role: string
  summary: string
  main: boolean
  fields: CharacterField[]
  notes: string
}

/** O nome para mostrar: "Sem nome" enquanto ela não escreveu um. */
export function characterName(character: { name: string }): string {
  return character.name.trim() || 'Sem nome'
}

/**
 * Ordem da lista (e do Markdown do backup): os principais primeiro; dentro de cada
 * grupo, por nome, sem diferenciar maiúsculas nem acentos; os sem nome no fim.
 */
export function compareCharacters(a: BookCharacter, b: BookCharacter): number {
  if (a.main !== b.main) return a.main ? -1 : 1
  const nameA = a.name.trim()
  const nameB = b.name.trim()
  if ((nameA === '') !== (nameB === '')) return nameA === '' ? 1 : -1
  return nameA.localeCompare(nameB, 'pt-BR', { sensitivity: 'base' }) || a.createdAt.localeCompare(b.createdAt)
}

/** As informações com que todo personagem novo começa (dá para renomear ou tirar). */
export const SUGGESTED_FIELDS = ['Idade', 'Espécie', 'Ocupação'] as const

export type CharacterListResult = { status: 'ok'; characters: BookCharacter[] } | { status: 'failed'; message: string }

export type SaveCharacterResult = { status: 'saved'; character: BookCharacter } | { status: 'failed'; message: string }

/** Resposta ao excluir. deletedAt: a data da exclusão, para o Desfazer. */
export type TrashCharacterResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

export type RestoreCharacterResult = { status: 'restored' } | { status: 'failed'; message: string }
