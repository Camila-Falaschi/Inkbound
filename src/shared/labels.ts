import { withoutSeparators } from './separator-text'
import type { Language } from './book'
import type { Fragment, FragmentKind, SeedSize } from './library-data'
import type { ItemKind, StructureNode } from './manuscript'

// Nomes e rótulos usados pelos dois lados: nas telas e nos arquivos que o
// processo principal gera (ex.: a cópia em Markdown do backup).

/** Nome de cada idioma escrito nele mesmo, como no design. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  'pt-BR': 'Português',
  'en-US': 'English',
  'it-IT': 'Italiano'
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
  'en-US': { part: 'Part', chapter: 'Chapter', scene: 'Scene' },
  'it-IT': { part: 'Parte', chapter: 'Capitolo', scene: 'Scena' }
}

/** Rótulo na folha, no idioma do texto: "Capítulo 3" · "Chapter 3" · "Capitolo 3" · "Part IV". */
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

// A data da quest: o dia em que ela foi pregada no quadro, o momento da inspiração (desde
// 2026-12-17, no lugar do número "Nº 07", que deixou de dizer a ordem quando o quadro
// passou a ser embaralhado e mostrava buracos ao excluir uma quest). Os meses são escritos
// aqui, e não pelo Intl, para sair igual no app e na cópia legível do backup.
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SHORT_MONTHS = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.']

/** A etiqueta do aviso: "12 dez." no ano atual; "12 dez. 2025" em outro ano. */
export function questDateLabel(isoDate: string, now: Date = new Date()): string {
  const date = new Date(isoDate)
  const day = `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`
  return date.getFullYear() === now.getFullYear() ? day : `${day} ${date.getFullYear()}`
}

/**
 * Por extenso, para a tela da quest e o leitor de tela: "12 de dezembro" no ano atual;
 * "12 de dezembro de 2025" em outro ano (ou sempre, com alwaysYear: a cópia do backup).
 */
export function questLongDate(isoDate: string, options: { now?: Date; alwaysYear?: boolean } = {}): string {
  const date = new Date(isoDate)
  const day = `${date.getDate()} de ${MONTHS[date.getMonth()]}`
  const sameYear = date.getFullYear() === (options.now ?? new Date()).getFullYear()
  return sameYear && !options.alwaysYear ? day : `${day} de ${date.getFullYear()}`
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

/**
 * As inspirações de uma quest (ajuste 28). Ficam guardadas num texto só, uma por linha;
 * uma quest de antes tem uma linha só.
 */
export function inspirationList(inspiration: string): string[] {
  return inspiration
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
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
  const premise = withoutSeparators(seed.premise).replace(/\s+/g, ' ').trim()
  if (premise.length <= SEED_NAME_LENGTH) return premise
  const cut = premise.slice(0, SEED_NAME_LENGTH)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > SEED_NAME_LENGTH / 2 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:—-]+$/, '')}…`
}
