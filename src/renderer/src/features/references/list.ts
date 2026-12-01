import type { StructureNode } from '../../../../shared/manuscript'
import type { BookReference } from '../../../../shared/references'
import { defaultLabel, findPath } from '../../lib/structure'
import { matchesSearch } from '../../lib/search'

// A aba Referências da tela "Comentários e referências" (etapa R2): a busca, os grupos
// por capítulo e onde está cada trecho. Funções puras.

/** Com busca: as referências que têm o texto no trecho ou no destino (sem maiúsculas nem acentos). */
export function filterReferences(
  references: BookReference[],
  search: string,
  targetLabel: (reference: BookReference) => string
): BookReference[] {
  if (search.trim() === '') return references
  return references.filter(
    (reference) => matchesSearch(reference.quote, search) || matchesSearch(targetLabel(reference), search)
  )
}

/** Um capítulo com as referências que saem dele, na ordem do livro. */
export interface ReferenceGroup {
  chapterId: string
  /** "Capítulo 3 · Lanternas" */
  heading: string
  references: BookReference[]
}

/** As referências agrupadas pelo capítulo onde está o trecho (a lista já vem na ordem do livro). */
export function groupReferences(references: BookReference[]): ReferenceGroup[] {
  const groups: ReferenceGroup[] = []
  for (const reference of references) {
    const last = groups[groups.length - 1]
    if (last && last.chapterId === reference.chapterId) {
      last.references.push(reference)
      continue
    }
    const heading = reference.chapterTitle
      ? `Capítulo ${reference.chapterNumber} · ${reference.chapterTitle}`
      : `Capítulo ${reference.chapterNumber}`
    groups.push({ chapterId: reference.chapterId, heading, references: [reference] })
  }
  return groups
}

/**
 * Onde está o trecho: "Capítulo 1 · parágrafo 3", com a cena quando o capítulo tem mais
 * de uma ("Capítulo 2 · Cena 2 · parágrafo 1").
 */
export function referenceWhere(reference: BookReference, nodes: StructureNode[]): string {
  const path = findPath(nodes, reference.sceneId)
  const chapter = path?.find((node) => node.kind === 'chapter')
  const scene = path?.[path.length - 1]
  const parts = [`Capítulo ${reference.chapterNumber}`]
  if (chapter && scene && chapter.children.length > 1) parts.push(defaultLabel(scene))
  parts.push(`parágrafo ${reference.paragraph}`)
  return parts.join(' · ')
}
