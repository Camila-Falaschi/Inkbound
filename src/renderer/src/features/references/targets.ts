import type { StructureNode } from '../../../../shared/manuscript'
import { defaultLabel } from '../../lib/structure'

// Os destinos de uma referência (capítulos e cenas) e o que o painel mostra deles.
// Funções puras: recebem a árvore do Manuscrito já carregada.

/** Um lugar do livro para onde uma referência pode levar. */
export interface ReferenceTarget {
  /** O id do capítulo ou da cena (o que fica guardado na marca). */
  id: string
  kind: 'chapter' | 'scene'
  /** "Capítulo 3 · Lanternas" ou "Capítulo 3 · Cena 2 · O Mercado". */
  label: string
  /** A cena que abre em "Ir ao trecho" (a do capítulo: a primeira dele); null = capítulo sem cena. */
  sceneId: string | null
}

/**
 * Os destinos possíveis, na ordem do livro: cada capítulo e, quando ele tem mais de uma
 * cena, cada cena dele (com uma cena só, ela fica escondida no app: o capítulo basta).
 */
export function referenceTargets(nodes: StructureNode[]): ReferenceTarget[] {
  const targets: ReferenceTarget[] = []
  for (const node of nodes) {
    if (node.kind !== 'chapter') {
      targets.push(...referenceTargets(node.children))
      continue
    }
    const chapterLabel = node.title ? `${defaultLabel(node)} · ${node.title}` : defaultLabel(node)
    targets.push({ id: node.id, kind: 'chapter', label: chapterLabel, sceneId: node.children[0]?.id ?? null })
    if (node.children.length > 1) {
      for (const scene of node.children) {
        const sceneLabel = [defaultLabel(node), defaultLabel(scene), scene.title].filter(Boolean).join(' · ')
        targets.push({ id: scene.id, kind: 'scene', label: sceneLabel, sceneId: scene.id })
      }
    }
  }
  return targets
}

/**
 * Um destino que não está na lista (a referência leva a uma cena escondida, de um
 * capítulo que ficou com uma cena só): vale o capítulo dela.
 */
export function findTarget(nodes: StructureNode[], targets: ReferenceTarget[], id: string): ReferenceTarget | null {
  const listed = targets.find((target) => target.id === id)
  if (listed) return listed
  const chapter = parentChapter(nodes, id)
  const chapterTarget = chapter ? targets.find((target) => target.id === chapter.id) : undefined
  // Mostra o capítulo, mas "Ir ao trecho" abre a própria cena.
  return chapterTarget ? { ...chapterTarget, sceneId: id } : null
}

function parentChapter(nodes: StructureNode[], sceneId: string): StructureNode | null {
  for (const node of nodes) {
    if (node.kind === 'chapter' && node.children.some((child) => child.id === sceneId)) return node
    const inside = parentChapter(node.children, sceneId)
    if (inside) return inside
  }
  return null
}

/** A primeira frase de um texto (para o painel): até o primeiro ponto, ou 160 letras. */
export function firstSentence(text: string): string {
  const firstParagraph = text.split('\n').find((line) => line.trim() !== '')?.trim() ?? ''
  const match = /^.+?[.!?…](?=\s|$)/u.exec(firstParagraph)
  const sentence = match ? match[0] : firstParagraph
  return sentence.length <= 160 ? sentence : `${sentence.slice(0, 159).trimEnd()}…`
}
