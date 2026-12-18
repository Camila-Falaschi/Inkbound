import type { DatabaseSync } from 'node:sqlite'
import type { Language } from '../../shared/book'
import type { StructureNode } from '../../shared/manuscript'
import type { BookReference } from '../../shared/references'
import { isRichTextDoc, paragraphNumbers, type RichTextNode } from '../../shared/rich-text'
import { getText } from '../repositories/manuscript-repo'
import { withBook } from './library-service'
import { getStructure } from './manuscript-service'
import { bookLanguage } from './structure-service'

// As referências do livro (etapa R2; ver shared/references.ts). Elas ficam dentro do
// texto de cada cena, então a lista é feita lendo os textos: cena por cena, na ordem do
// livro, num idioma (o da tela). Cenas e capítulos na lixeira ficam de fora.

const MAX_QUOTE = 200

/** Uma referência achada num texto: o destino, o parágrafo onde começa e o trecho. */
export interface ReferenceInText {
  referenceId: string
  targetId: string
  paragraph: number
  quote: string
}

/**
 * As referências de um texto, na ordem. A marca fica nos pedaços de texto; pedaços
 * seguidos da mesma referência (negrito no meio, ou o trecho passando de um parágrafo
 * para o outro) viram um trecho só. O parágrafo é o do começo (1 = o primeiro, contando
 * os vazios, como os números do lado a lado).
 */
export function referencesIn(doc: RichTextNode | null): ReferenceInText[] {
  const found: ReferenceInText[] = []
  let last: ReferenceInText | null = null

  function visit(node: RichTextNode, paragraph: number) {
    if (typeof node.text === 'string') {
      const mark = node.marks?.find((item) => item.type === 'reference')
      const referenceId = mark?.attrs?.['referenceId']
      const targetId = mark?.attrs?.['targetId']
      if (typeof referenceId !== 'string' || typeof targetId !== 'string') {
        last = null
        return
      }
      if (last && last.referenceId === referenceId) {
        last.quote += node.text
      } else {
        last = { referenceId, targetId, paragraph, quote: node.text }
        found.push(last)
      }
      return
    }
    if (node.type === 'hardBreak' && last) last.quote += ' '
    for (const child of node.content ?? []) visit(child, paragraph)
  }

  const numbers = paragraphNumbers(doc)
  ;(doc?.content ?? []).forEach((block, index) => {
    if (last) last.quote += ' ' // o trecho continua no parágrafo seguinte
    visit(block, numbers[index] ?? index + 1)
  })
  return found.map((item) => ({ ...item, quote: shorten(item.quote) }))
}

/** As referências do livro num idioma, na ordem do livro (capítulo, cena, lugar no texto). */
export function listLanguageReferences(db: DatabaseSync, language: Language): BookReference[] {
  const references: BookReference[] = []
  function visit(nodes: StructureNode[]) {
    for (const node of nodes) {
      if (node.kind !== 'chapter') {
        visit(node.children)
        continue
      }
      for (const scene of node.children) {
        for (const found of referencesIn(readDoc(getText(db, scene.id, language)?.body ?? null))) {
          references.push({
            referenceId: found.referenceId,
            targetId: found.targetId,
            sceneId: scene.id,
            chapterId: node.id,
            chapterNumber: node.number,
            chapterTitle: node.title,
            paragraph: found.paragraph,
            quote: found.quote
          })
        }
      }
    }
  }
  visit(getStructure(db, language))
  return references
}

// --- Pedido da tela (pelo IPC) -----------------------------------------------------------

export function listBookReferences(libraryDir: string, folderName: unknown, language: unknown): BookReference[] {
  return withBook(libraryDir, folderName, (db, book) => listLanguageReferences(db, bookLanguage(book, language)))
}

// O texto gravado de uma cena, ou null se ainda não há texto ou se ele não pôde ser lido
// (aí ele não tem referências, sem impedir a lista).
function readDoc(body: string | null): RichTextNode | null {
  if (!body) return null
  try {
    const doc: unknown = JSON.parse(body)
    return isRichTextDoc(doc) ? doc : null
  } catch {
    return null
  }
}

function shorten(quote: string): string {
  const text = quote.replace(/\s+/g, ' ').trim()
  return text.length <= MAX_QUOTE ? text : `${text.slice(0, MAX_QUOTE - 1).trimEnd()}…`
}
