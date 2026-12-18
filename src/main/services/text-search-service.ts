import type { DatabaseSync } from 'node:sqlite'
import type { Language } from '../../shared/book'
import type { StructureNode } from '../../shared/manuscript'
import type { TextHit } from '../../shared/quick-jump'
import { isRichTextDoc, paragraphNumbers, type RichTextNode } from '../../shared/rich-text'
import { findInText } from '../../shared/search'
import { getText } from '../repositories/manuscript-repo'
import { withBook } from './library-service'
import { getStructure } from './manuscript-service'
import { bookLanguage } from './structure-service'

// A busca rápida no texto do manuscrito (etapa D2): procura, num idioma, os parágrafos
// onde a busca aparece (sem diferenciar maiúsculas nem acentos), na ordem do livro.
// Um resultado por parágrafo, até um limite: a busca rápida é para pular para um lugar,
// não para listar todas as vezes que uma palavra aparece.

/** Menos letras que isso: não procura no texto (acharia quase todo parágrafo). */
export const MIN_TEXT_QUERY = 3
const MAX_HITS = 12
/** Quantas letras de cada lado do achado vão no pedaço mostrado. */
const AROUND = 40

/** Os parágrafos onde a busca aparece, na ordem do livro (cenas fora da lixeira). */
export function searchText(db: DatabaseSync, language: Language, query: string): TextHit[] {
  if (query.trim().length < MIN_TEXT_QUERY) return []
  const hits: TextHit[] = []
  function visit(nodes: StructureNode[]) {
    for (const node of nodes) {
      if (hits.length >= MAX_HITS) return
      if (node.kind !== 'chapter') {
        visit(node.children)
        continue
      }
      node.children.forEach((scene, index) => {
        if (hits.length >= MAX_HITS) return
        const doc = readDoc(getText(db, scene.id, language)?.body ?? null)
        const numbers = paragraphNumbers(doc)
        ;(doc?.content ?? []).forEach((block, at) => {
          if (hits.length >= MAX_HITS) return
          const text = paragraphText(block)
          const found = findInText(text, query)
          if (!found) return
          hits.push({
            sceneId: scene.id,
            chapterNumber: node.number,
            sceneNumber: node.children.length > 1 ? index + 1 : null,
            paragraph: numbers[at] ?? at + 1,
            snippet: snippetAround(text, found.start, found.end)
          })
        })
      })
    }
  }
  visit(getStructure(db, language))
  return hits
}

export function searchBookText(libraryDir: string, folderName: unknown, language: unknown, query: unknown): TextHit[] {
  const text = typeof query === 'string' ? query.slice(0, 200) : ''
  return withBook(libraryDir, folderName, (db, book) => searchText(db, bookLanguage(book, language), text))
}

/** O texto de um parágrafo (Shift+Enter vira espaço), como aparece na tela. */
function paragraphText(node: RichTextNode): string {
  if (typeof node.text === 'string') return node.text
  if (node.type === 'hardBreak') return ' '
  return (node.content ?? []).map(paragraphText).join('')
}

/** O pedaço em volta do achado, com "…" quando corta. */
export function snippetAround(text: string, start: number, end: number): string {
  const from = Math.max(0, start - AROUND)
  const to = Math.min(text.length, end + AROUND)
  const piece = text.slice(from, to).replace(/\s+/g, ' ').trim()
  return `${from > 0 ? '…' : ''}${piece}${to < text.length ? '…' : ''}`
}

// O texto gravado de uma cena, ou null (sem texto, ou ilegível: fica fora da busca).
function readDoc(body: string | null): RichTextNode | null {
  if (!body) return null
  try {
    const doc: unknown = JSON.parse(body)
    return isRichTextDoc(doc) ? doc : null
  } catch {
    return null
  }
}
