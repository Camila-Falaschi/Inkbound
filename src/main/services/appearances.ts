import type { DatabaseSync } from 'node:sqlite'
import type { Language } from '../../shared/book'
import type { ChapterAppearance } from '../../shared/characters'
import type { StructureNode } from '../../shared/manuscript'
import { namePattern } from '../../shared/names'
import { docPlainText, isRichTextDoc } from '../../shared/rich-text'
import { getText } from '../repositories/manuscript-repo'
import { withBook } from './library-service'
import { getStructure } from './manuscript-service'
import { bookLanguage } from './structure-service'

// Aparições de um personagem no manuscrito (etapa P2b): em quais capítulos o nome ou
// um apelido aparece. Regra (decisão dela): palavra inteira e escrita igual, com as
// mesmas maiúsculas e acentos — "Lu" não conta em "Luz", e "Rosa" não conta "rosa".
// A conta é num idioma (o escolhido no livro); capítulos na lixeira ficam de fora.

/** O texto de um capítulo, cena por cena, para a conta. */
export interface ChapterText {
  id: string
  number: number
  title: string
  scenes: { id: string; text: string }[]
}

// A regra de achar o nome mora em shared/names.ts (a tela usa a mesma para sublinhar
// os nomes no manuscrito).
export { namePattern }

/** Em quais capítulos os nomes aparecem (todos os capítulos, na ordem do livro). */
export function chapterAppearances(chapters: ChapterText[], names: string[]): ChapterAppearance[] {
  const pattern = namePattern(names)
  return chapters.map((chapter) => {
    const found = pattern ? chapter.scenes.find((scene) => pattern.test(scene.text)) : undefined
    return {
      chapterId: chapter.id,
      number: chapter.number,
      title: chapter.title,
      sceneId: found?.id ?? chapter.scenes[0]?.id ?? null,
      appears: found !== undefined
    }
  })
}

/** Os capítulos do livro (fora da lixeira) com o texto de cada cena, num idioma. */
export function bookChapterTexts(db: DatabaseSync, language: Language): ChapterText[] {
  const chapters: ChapterText[] = []
  function visit(nodes: StructureNode[]) {
    for (const node of nodes) {
      if (node.kind !== 'chapter') {
        visit(node.children)
        continue
      }
      chapters.push({
        id: node.id,
        number: node.number,
        title: node.title,
        scenes: node.children
          .filter((child) => child.kind === 'scene')
          .map((scene) => ({ id: scene.id, text: sceneText(db, scene.id, language) }))
      })
    }
  }
  visit(getStructure(db, language))
  return chapters
}

// O texto puro de uma cena; sem texto (ou ilegível), vazio: a conta segue com o resto.
function sceneText(db: DatabaseSync, id: string, language: Language): string {
  const body = getText(db, id, language)?.body
  if (!body) return ''
  try {
    const doc: unknown = JSON.parse(body)
    return isRichTextDoc(doc) ? docPlainText(doc) : ''
  } catch {
    return ''
  }
}

/** Pedido da tela (pelo IPC): os nomes chegam da ficha, como estão agora (mesmo antes de salvar). */
export function bookAppearances(
  libraryDir: string,
  folderName: unknown,
  language: unknown,
  names: unknown
): ChapterAppearance[] {
  const list = Array.isArray(names) ? names.filter((name): name is string => typeof name === 'string').slice(0, 40) : []
  return withBook(libraryDir, folderName, (db, book) =>
    chapterAppearances(bookChapterTexts(db, bookLanguage(book, language)), list)
  )
}
