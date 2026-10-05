import type { Language } from '../../../shared/book'
import type { ItemKind, StructureNode, TrashSummary } from '../../../shared/manuscript'
import { formatNumber, plural } from './format'

// Funções puras sobre a árvore ESTRUTURA (partes, capítulos e cenas).
// Não falam com o disco: recebem a árvore já carregada.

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

/** Nome padrão, usado quando o item ainda não tem título: "Parte I", "Capítulo 3", "Cena 2". */
export function defaultLabel(node: StructureNode): string {
  if (node.kind === 'part') return `Parte ${toRoman(node.number)}`
  if (node.kind === 'chapter') return `Capítulo ${node.number}`
  return `Cena ${node.number}`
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

/**
 * Nome do item na árvore. Com título: "I. A Partida" · "3. O Começo" · "O Mercado"
 * (cenas sem número: dentro do capítulo o título basta). Sem título: o nome padrão.
 */
export function itemLabel(node: StructureNode): string {
  if (!node.title) return defaultLabel(node)
  if (node.kind === 'part') return `${toRoman(node.number)}. ${node.title}`
  if (node.kind === 'chapter') return `${node.number}. ${node.title}`
  return node.title
}

/**
 * Caminho da raiz até o item: [parte, capítulo, cena], [capítulo, cena]...
 * null se o item não estiver na árvore (ex.: foi para a lixeira).
 */
export function findPath(nodes: StructureNode[], id: string): StructureNode[] | null {
  for (const node of nodes) {
    if (node.id === id) return [node]
    const inside = findPath(node.children, id)
    if (inside) return [node, ...inside]
  }
  return null
}

/**
 * Cenas são opcionais: um capítulo com uma cena só aparece como texto corrido,
 * sem a cena (o texto continua morando nela, no banco). Devolve essa cena
 * escondida, ou null quando não há cena escondida (capítulo com 0 ou 2+ cenas,
 * parte ou cena).
 */
export function soleScene(node: StructureNode): StructureNode | null {
  if (node.kind !== 'chapter' || node.children.length !== 1) return null
  return node.children[0] ?? null
}

/** O caminho sem a cena escondida: [parte, capítulo] em vez de [parte, capítulo, cena]. */
export function visiblePath(path: StructureNode[]): StructureNode[] {
  const parent = path.at(-2)
  return parent && soleScene(parent) ? path.slice(0, -1) : path
}

/** A primeira cena do livro, na ordem de leitura; null se não houver nenhuma. */
export function firstSceneId(nodes: StructureNode[]): string | null {
  for (const node of nodes) {
    if (node.kind === 'scene') return node.id
    const inside = firstSceneId(node.children)
    if (inside) return inside
  }
  return null
}

/** Lugar do item entre os irmãos (para saber se dá para subir ou descer). */
export function siblingPlace(nodes: StructureNode[], id: string): { isFirst: boolean; isLast: boolean } | null {
  const path = findPath(nodes, id)
  if (!path) return null
  const parent = path.at(-2)
  const siblings = parent ? parent.children : nodes
  const index = siblings.findIndex((node) => node.id === id)
  return { isFirst: index === 0, isLast: index === siblings.length - 1 }
}

const LANGUAGE_IN: Record<Language, string> = { 'pt-BR': 'em português', 'en-US': 'em inglês' }

/**
 * Frase da confirmação de exclusão: "Ele tem 2 cenas e 5.230 palavras."
 * null quando não há texto: aí a exclusão não pede confirmação.
 */
export function trashMessage(node: StructureNode, summary: TrashSummary, bookLanguages: Language[]): string | null {
  const texts = summary.wordsByLanguage
  if (texts.length === 0) return null

  const subject = node.kind === 'chapter' ? 'Ele' : 'Ela'

  // O que há dentro: os capítulos de uma parte, ou as cenas de um capítulo
  // (só se forem mais de uma: a cena única fica escondida, não se fala dela).
  let inside = ''
  if (node.kind === 'part' && summary.chapters > 0) inside = countOf(summary.chapters, 'capítulo', 'capítulos')
  if (node.kind === 'chapter' && summary.scenes > 1) inside = countOf(summary.scenes, 'cena', 'cenas')

  // O idioma só fica de fora quando o livro tem um idioma só e o texto é nele.
  const onlyLanguage = texts.length === 1 && bookLanguages.length === 1 && texts[0]?.language === bookLanguages[0]
  const words = texts
    .map(({ language, words: amount }, index) => {
      const number = index === 0 ? countOf(amount, 'palavra', 'palavras') : formatNumber(amount)
      return onlyLanguage ? number : `${number} ${LANGUAGE_IN[language]}`
    })
    .join(' e ')

  if (!inside) return `${subject} tem ${words}.`
  // Com dois idiomas, "e" apareceria duas vezes: "3 capítulos, com 100 palavras em português e 80 em inglês".
  return texts.length > 1 ? `${subject} tem ${inside}, com ${words}.` : `${subject} tem ${inside} e ${words}.`
}

// 1 → "1 cena"; 5230 → "5.230 cenas"
function countOf(amount: number, singular: string, pluralForm: string): string {
  return `${formatNumber(amount)} ${plural(amount, singular, pluralForm)}`
}
