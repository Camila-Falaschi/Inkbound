import type { Language } from './book'
import type { ItemKind, StructureNode } from './manuscript'

// Nomes e rótulos usados pelos dois lados: nas telas e nos arquivos que o
// processo principal gera (ex.: a cópia em Markdown do backup).

/** Nome de cada idioma escrito nele mesmo, como no design. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  'pt-BR': 'Português',
  'en-US': 'English'
}

/** 1 → "I", 4 → "IV", 14 → "XIV". Partes usam algarismos romanos, como no design. */
export function toRoman(value: number): string {
  const symbols: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I']
  ]
  let rest = value
  let result = ''
  for (const [amount, symbol] of symbols) {
    while (rest >= amount) {
      result += symbol
      rest -= amount
    }
  }
  return result
}

// Palavras dos rótulos da folha, no idioma do texto. A interface (árvore, avisos)
// continua em português; a folha é o livro, então segue o idioma em que se escreve.
const PAPER_WORDS: Record<Language, Record<ItemKind, string>> = {
  'pt-BR': { part: 'Parte', chapter: 'Capítulo', scene: 'Cena' },
  'en-US': { part: 'Part', chapter: 'Chapter', scene: 'Scene' }
}

/** Rótulo na folha, no idioma do texto: "Capítulo 3" · "Chapter 3" · "Scene 2" · "Part IV". */
export function paperLabel(node: StructureNode, language: Language): string {
  const number = node.kind === 'part' ? toRoman(node.number) : String(node.number)
  return `${PAPER_WORDS[language][node.kind]} ${number}`
}
