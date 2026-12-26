import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { SEPARATOR_LINE, TOPIC } from '../../../../shared/rich-text'
import { flattenText, searchKey } from '../../../../shared/search'

// Os temas do Brainstorm (ajuste 39): a página continua uma só, e os títulos (temas) a
// dividem. O índice ao lado sai daqui, do próprio texto; nada dele é gravado à parte.
//
//   - um TEMA começa num título e vai até o próximo título;
//   - uma PARTE começa na linha que separa ideias (-----) e vai até a próxima linha ou o
//     próximo título. No índice, ela aparece pelas primeiras palavras, dentro do tema;
//   - o COMEÇO é o que vem antes do primeiro título ou linha.
//
// Funções puras, sobre o documento do editor (os testes ficam em topics.test.ts).

export interface Section {
  kind: 'start' | 'topic' | 'part'
  /** O título do tema, ou as primeiras palavras ("" = tema ainda sem título). */
  title: string
  /** Onde começa e termina, em posições do documento (sempre entre dois blocos). */
  from: number
  to: number
  /** Uma parte dentro de um tema fica recuada no índice. */
  inside: boolean
}

const TITLE_LENGTH = 90

function blockText(block: ProseMirrorNode): string {
  return block.textBetween(0, block.content.size, ' ', ' ').replace(/\s+/g, ' ').trim()
}

/** O índice: os temas e as partes, na ordem do texto. */
export function outline(doc: ProseMirrorNode): Section[] {
  const sections: Section[] = []
  // O que está sendo lido: só entra no índice quando aparece algum texto (duas linhas
  // seguidas, ou uma linha logo antes de um título, não viram uma parte vazia).
  let open: { kind: 'start' | 'part'; from: number } | null = { kind: 'start', from: 0 }
  let inTopic = false

  doc.forEach((block, pos) => {
    if (block.type.name === TOPIC) {
      sections.push({ kind: 'topic', title: blockText(block), from: pos, to: pos, inside: false })
      open = null
      inTopic = true
    } else if (block.type.name === SEPARATOR_LINE) {
      open = { kind: 'part', from: pos }
    } else if (open) {
      const title = blockText(block)
      if (title === '') return
      sections.push({ ...open, title: title.slice(0, TITLE_LENGTH), to: open.from, inside: inTopic })
      open = null
    }
  })

  return sections.map((section, index) => {
    const next = sections.slice(index + 1).find((other) => section.kind !== 'topic' || other.kind === 'topic')
    return { ...section, to: next ? next.from : doc.content.size }
  })
}

/**
 * Para onde uma seção pode ir: "place" é o lugar no índice (0 = antes da primeira; o
 * tamanho da lista = no fim). Um tema só cai entre temas, e leva as partes dele; nada fica
 * antes do começo, que não sai do lugar. Devolve o lugar que vale, ou null se nada mudaria.
 */
export function dropPlace(sections: Section[], index: number, place: number): number | null {
  const moved = sections[index]
  if (!moved || moved.kind === 'start') return null
  let target = place
  if (moved.kind === 'topic') while (target < sections.length && sections[target]!.kind !== 'topic') target++
  if (target === 0 && sections[0]!.kind === 'start') target = 1
  const at = placePosition(sections, target)
  return at >= moved.from && at <= moved.to ? null : target
}

/** A posição no texto de um lugar do índice. */
export function placePosition(sections: Section[], place: number): number {
  return sections[place]?.from ?? sections.reduce((end, section) => Math.max(end, section.to), 0)
}

/** O lugar de "Mover para cima" e "Mover para baixo", ou null se já está na ponta. */
export function stepPlace(sections: Section[], index: number, step: -1 | 1): number | null {
  const moved = sections[index]
  if (!moved) return null
  if (moved.kind !== 'topic') {
    if (step === 1 && index === sections.length - 1) return null
    return index + (step === 1 ? 2 : -1) < 0 ? null : dropPlace(sections, index, index + (step === 1 ? 2 : -1))
  }
  const topics = sections.flatMap((section, at) => (section.kind === 'topic' ? [at] : []))
  const order = topics.indexOf(index)
  if (step === -1) return order === 0 ? null : topics[order - 1]!
  return order === topics.length - 1 ? null : (topics[order + 2] ?? sections.length)
}

// --- Procurar ------------------------------------------------------------------------

export interface Match {
  from: number
  to: number
}

// O texto achatado de cada parágrafo, guardado: num Brainstorm enorme, só o parágrafo que
// mudou é refeito a cada tecla (os outros continuam o mesmo objeto).
const flatBlocks = new WeakMap<ProseMirrorNode, { key: string; origin: number[]; ends: number[] }>()

function flatBlock(block: ProseMirrorNode) {
  let flat = flatBlocks.get(block)
  if (!flat) {
    // Cada pedaço que não é letra (Shift+Enter) ocupa uma posição: vira um espaço.
    flat = flattenText(block.textBetween(0, block.content.size, ' ', ' '))
    flatBlocks.set(block, flat)
  }
  return flat
}

/** Onde a busca aparece, sem diferenciar maiúsculas nem acentos, dentro de um pedaço do texto. */
export function findMatches(doc: ProseMirrorNode, query: string, from = 0, to = doc.content.size): Match[] {
  const wanted = searchKey(query.trim())
  if (wanted === '') return []
  const matches: Match[] = []
  doc.forEach((block, pos) => {
    if (!block.isTextblock || pos < from || pos >= to) return
    const { key, origin, ends } = flatBlock(block)
    for (let at = key.indexOf(wanted); at >= 0; at = key.indexOf(wanted, at + wanted.length)) {
      matches.push({ from: pos + 1 + origin[at]!, to: pos + 1 + ends[at + wanted.length - 1]! })
    }
  })
  return matches
}
