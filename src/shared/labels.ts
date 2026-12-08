import type { Language } from './book'
import type { Fragment, FragmentKind, SeedSize } from './library-data'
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

/** Tipos de fragmento, no cartão e no campo de captura: "Frase", "Citação"... */
export const FRAGMENT_KIND_LABELS: Record<FragmentKind, string> = {
  phrase: 'Frase',
  quote: 'Citação',
  word: 'Palavra',
  music: 'Música'
}

/** Tamanhos das seeds: no papel aparecem em maiúsculas ("CONTO"). */
export const SEED_SIZE_LABELS: Record<SeedSize, string> = {
  flash: 'Flash',
  short: 'Conto',
  novella: 'Novela',
  book: 'Pode virar livro'
}

/** O número da quest, como aparece no quadro e na cópia legível: 7 → "Nº 07". */
export function questNumberLabel(number: number): string {
  return `Nº ${String(number).padStart(2, '0')}`
}

/** O pull em palavras (para quem usa leitor de tela, ao lado das bolinhas e na cópia legível). */
export function pullLabel(pull: number): string {
  return pull >= 3 ? 'forte' : pull === 2 ? 'médio' : 'leve'
}

/**
 * Um fragmento numa linha de texto: a palavra com o significado, a citação com a fonte
 * ("petricor — cheiro de chuva", "A esperança… — Emily Dickinson"); os outros, só o texto.
 * Usado na faixa da estante, nos fragmentos anexados às seeds, no "Guardar como seed"
 * e no Brainstorm de uma seed promovida a livro.
 */
export function fragmentLine(fragment: Pick<Fragment, 'kind' | 'text' | 'source' | 'meaning'>): string {
  const extra = fragment.kind === 'word' ? fragment.meaning : fragment.kind === 'quote' ? fragment.source : ''
  return extra ? `${fragment.text} — ${extra}` : fragment.text
}

/** Título de um livro sem nome nenhum ainda (ele pode ser mudado em Editar livro). */
export const UNTITLED_BOOK = 'Sem título'

/**
 * O título do livro que nasce ao promover uma seed: o do conto; sem ele, o da seed;
 * sem nenhum dos dois, "Sem título". (A tela usa para a confirmação; o processo
 * principal, para criar o livro.)
 */
export function promotedBookTitle(seed: { title: string }, story: { title: string } | null): string {
  return story?.title.trim() || seed.title.trim() || UNTITLED_BOOK
}

/** Quantas letras da ideia fazem as vezes de nome, quando a seed não tem título. */
const SEED_NAME_LENGTH = 48

/**
 * O nome de uma seed numa linha (ex.: no caminho da tela do conto, no nome do
 * arquivo do conto no backup): o título, ou as primeiras palavras da ideia
 * ("Um faroleiro recebe cartas endereçadas…").
 */
export function seedName(seed: { title: string; premise: string }): string {
  if (seed.title) return seed.title
  const premise = seed.premise.replace(/\s+/g, ' ').trim()
  if (premise.length <= SEED_NAME_LENGTH) return premise
  const cut = premise.slice(0, SEED_NAME_LENGTH)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > SEED_NAME_LENGTH / 2 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:—-]+$/, '')}…`
}
