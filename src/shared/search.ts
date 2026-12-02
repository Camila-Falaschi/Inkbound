// Busca por texto sem diferenciar maiúsculas nem acentos, usada pelos dois lados
// (as telas filtram listas; o main procura no texto do manuscrito, na busca rápida).

/** O texto "achatado" para comparar: "Saudade, ÂNIMO" → "saudade, animo". */
export function searchKey(text: string): string {
  // NFD separa a letra do acento ("â" vira "a" + "^"); depois os acentos saem.
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
}

/**
 * Onde a busca aparece num texto, sem diferenciar maiúsculas nem acentos: o começo e o
 * fim no texto ORIGINAL (com os acentos), ou null. Cada letra é achatada sozinha, para
 * saber de qual letra original veio cada letra achatada.
 */
export function findInText(text: string, query: string, from = 0): { start: number; end: number } | null {
  const wanted = searchKey(query.trim())
  if (wanted === '') return null
  let key = ''
  const origin: number[] = [] // origin[i] = a letra original de onde veio a letra achatada i
  const letters = Array.from(text)
  let position = 0
  for (const letter of letters) {
    for (const flat of searchKey(letter)) {
      key += flat
      origin.push(position)
    }
    position += letter.length
  }
  const fromKey = origin.findIndex((index) => index >= from)
  const at = key.indexOf(wanted, fromKey < 0 ? key.length : fromKey)
  if (at < 0) return null
  const last = origin[at + wanted.length - 1]!
  // O fim é logo depois da última letra original usada (que pode ter 2 unidades).
  const lastLetter = Array.from(text.slice(last))[0] ?? ''
  return { start: origin[at]!, end: last + lastLetter.length }
}
