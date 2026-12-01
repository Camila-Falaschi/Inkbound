import type { CharacterField } from './characters'

// Lugares do livro, usados pelos dois lados (ver a migração 012).
//
// Um lugar é do livro e vale para os dois idiomas, como os personagens, mas a ficha é
// mais simples: nome, tipo, informações livres (começam vazias) e notas.

/** Uma informação do lugar ("Clima: frio"): o mesmo formato das informações do personagem. */
export type PlaceField = CharacterField

/** Um lugar, como as telas recebem. */
export interface Place {
  id: string
  /** Pode estar vazio (a tela mostra "Sem nome"). */
  name: string
  /** O tipo, numa linha: "Cidade portuária", "Floresta". */
  kind: string
  fields: PlaceField[]
  notes: string
  createdAt: string
  updatedAt: string
}

/** O que a ficha manda para salvar (o lugar inteiro, como está na tela). */
export interface PlaceInput {
  name: string
  kind: string
  fields: PlaceField[]
  notes: string
}

/** O nome para mostrar: "Sem nome" enquanto ela não escreveu um. */
export function placeName(place: { name: string }): string {
  return place.name.trim() || 'Sem nome'
}

/**
 * Ordem da lista (e do Markdown do backup): por nome, sem diferenciar maiúsculas nem
 * acentos; os sem nome no fim.
 */
export function comparePlaces(a: Place, b: Place): number {
  const nameA = a.name.trim()
  const nameB = b.name.trim()
  if ((nameA === '') !== (nameB === '')) return nameA === '' ? 1 : -1
  return nameA.localeCompare(nameB, 'pt-BR', { sensitivity: 'base' }) || a.createdAt.localeCompare(b.createdAt)
}

export type PlaceListResult = { status: 'ok'; places: Place[] } | { status: 'failed'; message: string }

export type SavePlaceResult = { status: 'saved'; place: Place } | { status: 'failed'; message: string }

/** Resposta ao excluir. deletedAt: a data da exclusão, para o Desfazer. */
export type TrashPlaceResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

export type RestorePlaceResult = { status: 'restored' } | { status: 'failed'; message: string }
