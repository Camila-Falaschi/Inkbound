// Busca por texto nas telas, sem diferenciar maiúsculas nem acentos.

/** O texto "achatado" para comparar: "Saudade, ÂNIMO" → "saudade, animo". */
export function searchKey(text: string): string {
  // NFD separa a letra do acento ("â" vira "a" + "^"); depois os acentos saem.
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
}

/** O texto contém a busca? Busca vazia (ou só espaços) não acha nada. */
export function matchesSearch(text: string, query: string): boolean {
  const key = searchKey(query.trim())
  return key !== '' && searchKey(text).includes(key)
}
