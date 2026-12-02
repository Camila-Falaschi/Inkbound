import { searchKey } from '../../../shared/search'

// Busca por texto nas telas, sem diferenciar maiúsculas nem acentos. O achatamento
// (searchKey) mora em shared/search.ts, porque o main também procura (busca rápida).

export { searchKey }

/** O texto contém a busca? Busca vazia (ou só espaços) não acha nada. */
export function matchesSearch(text: string, query: string): boolean {
  const key = searchKey(query.trim())
  return key !== '' && searchKey(text).includes(key)
}
