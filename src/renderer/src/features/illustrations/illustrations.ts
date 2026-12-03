import { illustrationsAt, type Illustration, type IllustrationDisplay } from '../../../../shared/illustrations'
import type { StructureNode } from '../../../../shared/manuscript'
import type { ReferenceTarget } from '../references/targets'

// A tela de Ilustrações (D8a): a ordem em que aparecem no livro, os rótulos e o arrastar.
// Funções puras. Os lugares possíveis são os mesmos destinos das referências (capítulos
// e, quando o capítulo tem mais de uma, as cenas), mais o começo do livro.

export const DISPLAY_LABELS: Record<IllustrationDisplay, string> = {
  full: 'Página inteira',
  centered: 'Centralizada',
  caption: 'Com legenda'
}

/** "No começo do livro" ou "depois do Capítulo 3 · Lanternas". */
export function placeLabel(afterId: string | null, targets: ReferenceTarget[]): string {
  if (afterId === null) return 'No começo do livro'
  const target = targets.find((item) => item.id === afterId)
  return target ? `Depois do ${target.label}` : 'Num lugar que não existe mais'
}

/** O que aparece embaixo da miniatura: "Página inteira · Depois do Capítulo 3". */
export function cardLabel(illustration: Illustration, targets: ReferenceTarget[]): string {
  return `${DISPLAY_LABELS[illustration.display]} · ${placeLabel(illustration.afterId, targets)}`
}

/**
 * Na ordem do livro: primeiro as do começo, depois as de cada capítulo ou cena na ordem
 * do manuscrito; no mesmo lugar, pela posição. As de um lugar que não está na lista
 * (na lixeira) ficam no fim.
 */
export function inBookOrder(illustrations: Illustration[], targets: ReferenceTarget[]): Illustration[] {
  const rank = (afterId: string | null) => {
    if (afterId === null) return -1
    const index = targets.findIndex((target) => target.id === afterId)
    return index < 0 ? targets.length : index
  }
  return [...illustrations].sort(
    (a, b) => rank(a.afterId) - rank(b.afterId) || a.position - b.position || a.createdAt.localeCompare(b.createdAt)
  )
}

/**
 * Arrastar: a ilustração vai para antes da outra, se as duas ficam no mesmo lugar.
 * Devolve o lugar e os ids na ordem nova, ou null (lugares diferentes, ou nada muda).
 */
export function moveBefore(
  illustrations: Illustration[],
  draggedId: string,
  targetId: string
): { afterId: string | null; ids: string[] } | null {
  const dragged = illustrations.find((item) => item.id === draggedId)
  const target = illustrations.find((item) => item.id === targetId)
  if (!dragged || !target || dragged.id === target.id || dragged.afterId !== target.afterId) return null
  const before = illustrations
    .filter((item) => item.afterId === dragged.afterId)
    .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
    .map((item) => item.id)
  const ids = before.filter((id) => id !== draggedId)
  ids.splice(ids.indexOf(targetId), 0, draggedId)
  return ids.join() === before.join() ? null : { afterId: dragged.afterId, ids }
}

/**
 * As ilustrações da folha de uma cena (D8b), em cima e embaixo do texto:
 * - em cima: as do começo do livro, só na primeira cena dele;
 * - embaixo: as da própria cena e, se ela é a última do capítulo, as do capítulo.
 */
export function illustrationsOnPage(
  illustrations: Illustration[],
  path: StructureNode[],
  firstSceneId: string | null
): { top: Illustration[]; bottom: Illustration[] } {
  const scene = path[path.length - 1]
  if (!scene) return { top: [], bottom: [] }
  const chapter = path.findLast((node) => node.kind === 'chapter')
  const lastOfChapter = chapter !== undefined && chapter.children[chapter.children.length - 1]?.id === scene.id
  return {
    top: scene.id === firstSceneId ? illustrationsAt(illustrations, null) : [],
    bottom: [
      ...illustrationsAt(illustrations, scene.id),
      ...(lastOfChapter ? illustrationsAt(illustrations, chapter.id) : [])
    ]
  }
}
