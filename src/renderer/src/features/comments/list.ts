import type { BookCommentEntry, CommentKind } from '../../../../shared/comments'
import type { StructureNode } from '../../../../shared/manuscript'
import { matchesSearch } from '../../lib/search'
import { defaultLabel, findPath, itemLabel } from '../../lib/structure'

// A lista da tela "Comentários": o que aparece (aba, tipo, busca), em que ordem e
// com que nomes. Funções puras: recebem os comentários e a árvore já carregados.

export interface CommentFilters {
  /** true = a aba Resolvidos; false = a aba Abertos. */
  resolved: boolean
  /** null = todos os tipos. */
  kind: CommentKind | null
  search: string
}

/** Os comentários da aba, do tipo e com a busca (no comentário ou no trecho, sem maiúsculas nem acentos). */
export function filterComments<T extends BookCommentEntry>(comments: T[], filters: CommentFilters): T[] {
  const search = filters.search.trim()
  return comments.filter(
    (comment) =>
      (comment.resolvedAt !== null) === filters.resolved &&
      (filters.kind === null || comment.kind === filters.kind) &&
      (search === '' || matchesSearch(comment.body, search) || matchesSearch(comment.quote, search))
  )
}

/** Um comentário na lista, com a cena onde está e se o nome dela aparece. */
export interface CommentItem<T> {
  comment: T
  scene: StructureNode | null
  /** A cena só aparece quando o capítulo tem mais de uma (cenas são opcionais). */
  showScene: boolean
}

/** Os comentários de um capítulo. chapter null = cena que não está na árvore (não deveria acontecer). */
export interface CommentGroup<T> {
  chapter: StructureNode | null
  items: CommentItem<T>[]
}

/**
 * Os comentários em grupos, um por capítulo, na ordem do livro; dentro do capítulo, na
 * ordem do texto. Os que perderam o trecho vão para o fim da cena, do mais antigo ao mais novo.
 */
export function groupByChapter<T extends BookCommentEntry>(comments: T[], nodes: StructureNode[]): CommentGroup<T>[] {
  const scenes = scenesInOrder(nodes)
  const order = (comment: T) => scenes.get(comment.sceneId)?.order ?? Number.POSITIVE_INFINITY
  const sorted = [...comments].sort(
    (a, b) =>
      order(a) - order(b) ||
      (a.place?.offset ?? Number.POSITIVE_INFINITY) - (b.place?.offset ?? Number.POSITIVE_INFINITY) ||
      a.createdAt.localeCompare(b.createdAt)
  )

  const groups: CommentGroup<T>[] = []
  for (const comment of sorted) {
    const place = scenes.get(comment.sceneId)
    const chapter = place?.chapter ?? null
    const item = { comment, scene: place?.scene ?? null, showScene: (chapter?.children.length ?? 0) > 1 }
    const last = groups.at(-1)
    if (last && last.chapter?.id === chapter?.id) last.items.push(item)
    else groups.push({ chapter, items: [item] })
  }
  return groups
}

/** O título do grupo: "Capítulo 1 · O Começo" (a tela põe em maiúsculas), ou só "Capítulo 1". */
export function chapterHeading(chapter: StructureNode | null): string {
  if (!chapter) return 'Sem capítulo'
  return chapter.title ? `${defaultLabel(chapter)} · ${chapter.title}` : defaultLabel(chapter)
}

/** O "Onde" do painel: "Capítulo 1 · Cena 2 · parágrafo 3" (sem a cena, se ela estiver escondida). */
export function commentWhere(comment: BookCommentEntry, nodes: StructureNode[]): string {
  const path = findPath(nodes, comment.sceneId) ?? []
  const chapter = path.find((node) => node.kind === 'chapter')
  const scene = path.at(-1)
  const parts: string[] = []
  if (chapter) parts.push(defaultLabel(chapter))
  if (chapter && scene && chapter.children.length > 1) parts.push(itemLabel(scene))
  parts.push(comment.place ? `parágrafo ${comment.place.paragraph}` : 'o trecho não está mais no texto')
  return parts.join(' · ')
}

// Cada cena do livro, na ordem de leitura, com o capítulo onde está.
function scenesInOrder(nodes: StructureNode[]): Map<string, { order: number; chapter: StructureNode; scene: StructureNode }> {
  const scenes = new Map<string, { order: number; chapter: StructureNode; scene: StructureNode }>()
  function visit(list: StructureNode[], chapter: StructureNode | null) {
    for (const node of list) {
      if (node.kind === 'scene' && chapter) scenes.set(node.id, { order: scenes.size, chapter, scene: node })
      visit(node.children, node.kind === 'chapter' ? node : chapter)
    }
  }
  visit(nodes, null)
  return scenes
}
