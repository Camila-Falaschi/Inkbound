import type { Language } from '../../shared/book'
import type { ContinueWriting } from '../../shared/home'
import { paperLabel } from '../../shared/labels'
import type { StructureNode } from '../../shared/manuscript'
import { docParagraphs, isRichTextDoc } from '../../shared/rich-text'
import { latestSceneText } from '../repositories/manuscript-repo'
import { listBooks, withBook } from './library-service'
import { getStructure } from './manuscript-service'

// O Início: "Continuar escrevendo" (onde ela parou). Os dias de escrita ficam no
// library-data-service; a quest do dia é sorteada no ipc, como o fragmento do dia.

/** Uma frase mais longa que isto aparece encurtada, com "…". */
const MAX_SENTENCE_LENGTH = 90

// Fim de frase: ponto, exclamação, interrogação ou reticências, talvez seguidos de
// aspas ou parênteses que fecham ("Olhe só.”).
const SENTENCE_END = /[.!?…]["”’»)\]]*$/u
const SENTENCE_BREAK = /(?<=[.!?…]["”’»)\]]*)\s+/u

/**
 * A última frase de um texto (parágrafos sem formatação, os vazios já fora) e se
 * ela ficou pela metade. Frase longa é encurtada no fim de uma palavra.
 * Sem texto: null.
 */
export function stoppingPoint(paragraphs: readonly string[]): { sentence: string; midSentence: boolean } | null {
  const last = paragraphs.at(-1)?.replace(/\s+/g, ' ').trim()
  if (!last) return null
  const sentence = last.split(SENTENCE_BREAK).filter((piece) => piece !== '').at(-1) ?? last
  return { sentence: shorten(sentence), midSentence: !SENTENCE_END.test(sentence) }
}

function shorten(sentence: string): string {
  if (sentence.length <= MAX_SENTENCE_LENGTH) return sentence
  const cut = sentence.slice(0, MAX_SENTENCE_LENGTH)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:—-]+$/u, '')}…`
}

/**
 * Onde fica a cena, como o Início mostra: "Capítulo 4, Cinzas", e "· Cena 2" quando o
 * capítulo tem mais de uma cena. A interface é em português, mesmo num texto em inglês.
 * Cena que não está na árvore: null.
 */
export function sceneWhere(nodes: readonly StructureNode[], sceneId: string): string | null {
  for (const node of nodes) {
    if (node.kind === 'chapter') {
      const scene = node.children.find((child) => child.id === sceneId)
      if (scene) {
        const chapter = `${paperLabel(node, 'pt-BR')}${node.title ? `, ${node.title}` : ''}`
        return node.children.length > 1 ? `${chapter} · Cena ${scene.number}` : chapter
      }
    }
    const inside = sceneWhere(node.children, sceneId)
    if (inside) return inside
  }
  return null
}

/**
 * "Continuar escrevendo": entre os livros fora dos Arquivados, a cena com o texto
 * salvo por último, onde ela fica e a última frase. Um livro que não abre fica de
 * fora (a estante já mostra o problema). Nenhum texto escrito: null.
 */
export function findContinueWriting(libraryDir: string): ContinueWriting | null {
  let latest: LatestText | null = null
  for (const entry of listBooks(libraryDir)) {
    if (entry.status !== 'ok' || entry.book.shelf === 'archived') continue
    let candidate: LatestText | null = null
    try {
      candidate = withBook(libraryDir, entry.folderName, (db, book) => {
        const row = latestSceneText(db)
        const language = book.languages.find((candidate) => candidate === row?.language)
        if (!row || !language) return null
        return { folderName: entry.folderName, sceneId: row.item_id, language, body: row.body, updatedAt: row.updated_at }
      })
    } catch {
      continue // livro que não abre: segue para os outros
    }
    if (candidate && (!latest || candidate.updatedAt > latest.updatedAt)) latest = candidate
  }
  if (!latest) return null

  const found = latest
  const doc: unknown = JSON.parse(found.body)
  const point = isRichTextDoc(doc) ? stoppingPoint(docParagraphs(doc)) : null
  if (!point) return null
  return withBook(libraryDir, found.folderName, (db, book) => {
    const where = sceneWhere(getStructure(db, found.language), found.sceneId)
    if (!where) return null
    return {
      folderName: found.folderName,
      book,
      language: found.language,
      sceneId: found.sceneId,
      where,
      lastSentence: point.sentence,
      midSentence: point.midSentence
    }
  })
}

/** O texto salvo por último num livro (para comparar os livros entre si). */
interface LatestText {
  folderName: string
  sceneId: string
  language: Language
  body: string
  updatedAt: string
}
