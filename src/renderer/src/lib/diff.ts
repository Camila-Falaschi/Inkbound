import { countWords } from '../../../shared/rich-text'

// Comparação de duas versões de um texto: o que ficou igual, o que saiu e o que entrou.
// Funções puras, sem biblioteca: usa a "maior sequência em comum" (LCS, em inglês),
// a técnica clássica dos comparadores de texto.
//
// 1. Compara parágrafo por parágrafo.
// 2. Quando um parágrafo saiu e outro entrou no mesmo lugar, e os dois são
//    parecidos, desce para as palavras: só as palavras trocadas ficam marcadas.

/** Um pedaço do resultado: igual nos dois, saiu (só no antigo) ou entrou (só no novo). */
export interface DiffPart<T> {
  kind: 'same' | 'removed' | 'added'
  value: T
}

/** Um parágrafo na comparação. "changed" = parecido nos dois, com palavras trocadas. */
export type ParagraphDiff =
  | { kind: 'same' | 'removed' | 'added'; text: string }
  | { kind: 'changed'; parts: DiffPart<string>[] }

export interface Comparison {
  paragraphs: ParagraphDiff[]
  /** Palavras do novo menos palavras do antigo (+148, −30...). */
  wordsDelta: number
  /** Quantos parágrafos mudaram (trocar um parágrafo por outro conta como um). */
  changedParagraphs: number
}

// Acima deste tamanho (linhas × colunas da tabela), a comparação fina ficaria
// pesada demais: o trecho do meio é tratado como "saiu tudo, entrou tudo".
const MAX_TABLE = 2_000_000

/** Compara duas listas e devolve as partes iguais, as que saíram e as que entraram, na ordem. */
export function diffLists<T>(before: T[], after: T[]): DiffPart<T>[] {
  // O começo e o fim iguais saem da conta logo (o caso mais comum: mudou só o meio).
  let start = 0
  while (start < before.length && start < after.length && before[start] === after[start]) start++
  let endBefore = before.length
  let endAfter = after.length
  while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) {
    endBefore--
    endAfter--
  }

  const head = before.slice(0, start).map((value): DiffPart<T> => ({ kind: 'same', value }))
  const tail = before.slice(endBefore).map((value): DiffPart<T> => ({ kind: 'same', value }))
  const a = before.slice(start, endBefore)
  const b = after.slice(start, endAfter)

  let middle: DiffPart<T>[]
  if ((a.length + 1) * (b.length + 1) > MAX_TABLE) {
    middle = [
      ...a.map((value): DiffPart<T> => ({ kind: 'removed', value })),
      ...b.map((value): DiffPart<T> => ({ kind: 'added', value }))
    ]
  } else {
    middle = lcsDiff(a, b)
  }
  return [...head, ...middle, ...tail]
}

// A tabela da LCS: lengths[i][j] = tamanho da maior sequência em comum entre
// a[i..] e b[j..]. Depois, anda pela tabela do começo ao fim montando o resultado.
function lcsDiff<T>(a: T[], b: T[]): DiffPart<T>[] {
  const width = b.length + 1
  const lengths = new Uint32Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i * width + j] =
        a[i] === b[j]
          ? lengths[(i + 1) * width + j + 1]! + 1
          : Math.max(lengths[(i + 1) * width + j]!, lengths[i * width + j + 1]!)
    }
  }

  const result: DiffPart<T>[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      result.push({ kind: 'same', value: a[i]! })
      i++
      j++
    } else if (lengths[(i + 1) * width + j]! >= lengths[i * width + j + 1]!) {
      result.push({ kind: 'removed', value: a[i]! })
      i++
    } else {
      result.push({ kind: 'added', value: b[j]! })
      j++
    }
  }
  while (i < a.length) result.push({ kind: 'removed', value: a[i++]! })
  while (j < b.length) result.push({ kind: 'added', value: b[j++]! })
  return result
}

/** Compara dois textos dados como listas de parágrafos (o antigo e o novo). */
export function compareParagraphs(before: string[], after: string[]): Comparison {
  const parts = diffLists(before, after)
  const paragraphs: ParagraphDiff[] = []
  let changedParagraphs = 0

  // Junta cada sequência de "saiu" e "entrou" seguidos (um trecho reescrito).
  let index = 0
  while (index < parts.length) {
    const part = parts[index]!
    if (part.kind === 'same') {
      paragraphs.push({ kind: 'same', text: part.value })
      index++
      continue
    }
    const removed: string[] = []
    const added: string[] = []
    while (index < parts.length && parts[index]!.kind !== 'same') {
      const current = parts[index]!
      if (current.kind === 'removed') removed.push(current.value)
      else added.push(current.value)
      index++
    }
    changedParagraphs += Math.max(removed.length, added.length)
    paragraphs.push(...pairUp(removed, added))
  }

  const words = (texts: string[]) => texts.reduce((sum, text) => sum + countWords(text), 0)
  return { paragraphs, wordsDelta: words(after) - words(before), changedParagraphs }
}

// Um parágrafo que saiu e outro que entrou na mesma posição viram "changed"
// quando são parecidos (metade ou mais das palavras em comum); senão, ficam
// como "saiu" e "entrou", inteiros.
const SIMILAR_ENOUGH = 0.5

function pairUp(removed: string[], added: string[]): ParagraphDiff[] {
  const result: ParagraphDiff[] = []
  const pairs = Math.min(removed.length, added.length)
  for (let k = 0; k < pairs; k++) {
    const parts = diffLists(tokens(removed[k]!), tokens(added[k]!))
    if (similarity(parts) >= SIMILAR_ENOUGH) {
      result.push({ kind: 'changed', parts: mergeParts(parts) })
    } else {
      result.push({ kind: 'removed', text: removed[k]! }, { kind: 'added', text: added[k]! })
    }
  }
  for (const text of removed.slice(pairs)) result.push({ kind: 'removed', text })
  for (const text of added.slice(pairs)) result.push({ kind: 'added', text })
  return result
}

// Palavras e espaços, cada um como um pedaço: "Luna correu." → ["Luna", " ", "correu."].
function tokens(text: string): string[] {
  return text.match(/\s+|[^\s]+/g) ?? []
}

// Quanto das palavras ficou igual, de 0 a 1: palavras em comum divididas pelas
// palavras do parágrafo maior (espaços não contam).
function similarity(parts: DiffPart<string>[]): number {
  let same = 0
  let onlyBefore = 0
  let onlyAfter = 0
  for (const part of parts) {
    if (/^\s+$/.test(part.value)) continue
    if (part.kind === 'same') same++
    else if (part.kind === 'removed') onlyBefore++
    else onlyAfter++
  }
  const longest = Math.max(same + onlyBefore, same + onlyAfter)
  return longest === 0 ? 1 : same / longest
}

// Junta pedaços vizinhos do mesmo tipo: ["Luna", " ", "correu"] → ["Luna correu"].
function mergeParts(parts: DiffPart<string>[]): DiffPart<string>[] {
  const result: DiffPart<string>[] = []
  for (const part of parts) {
    const last = result.at(-1)
    if (last && last.kind === part.kind) last.value += part.value
    else result.push({ ...part })
  }
  return result
}
