// Busca por texto sem diferenciar maiúsculas nem acentos, usada pelos dois lados
// (as telas filtram listas; o main procura no texto do manuscrito, na busca rápida).

/** O texto "achatado" para comparar: "Saudade, ÂNIMO" → "saudade, animo". */
export function searchKey(text: string): string {
  // NFD separa a letra do acento ("â" vira "a" + "^"); depois os acentos saem.
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
}

/**
 * O texto achatado, sabendo de onde veio cada letra: origin[i] e ends[i] são o começo e o fim,
 * no texto original, da letra que deu a letra achatada i. Cada letra é achatada sozinha.
 */
export function flattenText(text: string): { key: string; origin: number[]; ends: number[] } {
  let key = ''
  const origin: number[] = []
  const ends: number[] = []
  let position = 0
  for (const letter of text) {
    const flat = searchKey(letter)
    key += flat
    for (let index = 0; index < flat.length; index++) {
      origin.push(position)
      ends.push(position + letter.length)
    }
    position += letter.length
  }
  return { key, origin, ends }
}

/**
 * Onde a busca aparece num texto, sem diferenciar maiúsculas nem acentos: o começo e o
 * fim no texto ORIGINAL (com os acentos), ou null.
 */
export function findInText(text: string, query: string, from = 0): { start: number; end: number } | null {
  const wanted = searchKey(query.trim())
  if (wanted === '') return null
  const { key, origin, ends } = flattenText(text)
  const fromKey = origin.findIndex((index) => index >= from)
  const at = key.indexOf(wanted, fromKey < 0 ? key.length : fromKey)
  if (at < 0) return null
  return { start: origin[at]!, end: ends[at + wanted.length - 1]! }
}
