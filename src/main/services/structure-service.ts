import type { Book, Language } from '../../shared/book'
import type { StructureNode, TrashSummary } from '../../shared/manuscript'
import { isRichTextDoc, type RichTextDoc } from '../../shared/rich-text'
import { withBook } from './library-service'
import {
  addChapter,
  addPart,
  addScene,
  getSceneText,
  getStructure,
  getTrashSummary,
  moveItem,
  renameItem,
  restoreItem,
  saveSceneText,
  StructureError,
  trashItem
} from './manuscript-service'

// Pedidos da árvore ESTRUTURA que chegam da tela pelo IPC.
// Cada função abre o livro pelo nome da pasta, confere os dados recebidos
// (eles vêm da tela, então chegam como "unknown"), chama a regra do
// manuscript-service e fecha o livro.
//
// Idioma: até existir a troca PT/EN (passo 13), a árvore mostra e renomeia os
// títulos no primeiro idioma do livro, o mesmo usado nas palavras da Visão geral.

export function getBookStructure(
  libraryDir: string,
  folderName: unknown
): { language: Language; nodes: StructureNode[] } {
  return withBook(libraryDir, folderName, (db, book) => {
    const language = structureLanguage(book)
    return { language, nodes: getStructure(db, language) }
  })
}

/** Nova parte, no fim do livro. */
export function addBookPart(libraryDir: string, folderName: unknown): { itemId: string; sceneId: null } {
  return withBook(libraryDir, folderName, (db) => ({ itemId: addPart(db), sceneId: null }))
}

/** Novo capítulo no fim do livro (partId null) ou de uma parte. Devolve também a primeira cena. */
export function addBookChapter(
  libraryDir: string,
  folderName: unknown,
  partId: unknown
): { itemId: string; sceneId: string } {
  const parent = partId === null ? null : asId(partId)
  return withBook(libraryDir, folderName, (db) => {
    const { chapterId, sceneId } = addChapter(db, parent)
    return { itemId: chapterId, sceneId }
  })
}

/** Nova cena, no fim de um capítulo. */
export function addBookScene(
  libraryDir: string,
  folderName: unknown,
  chapterId: unknown
): { itemId: string; sceneId: string } {
  const chapter = asId(chapterId)
  return withBook(libraryDir, folderName, (db) => {
    const sceneId = addScene(db, chapter)
    return { itemId: sceneId, sceneId }
  })
}

export function renameBookItem(libraryDir: string, folderName: unknown, itemId: unknown, title: unknown): void {
  const id = asId(itemId)
  if (typeof title !== 'string') throw new StructureError('Pedido inválido: o título precisa ser um texto.')
  withBook(libraryDir, folderName, (db, book) => renameItem(db, id, structureLanguage(book), title))
}

export function moveBookItem(libraryDir: string, folderName: unknown, itemId: unknown, direction: unknown): void {
  const id = asId(itemId)
  if (direction !== 'up' && direction !== 'down') {
    throw new StructureError('Pedido inválido: a direção precisa ser "up" ou "down".')
  }
  withBook(libraryDir, folderName, (db) => moveItem(db, id, direction))
}

/** O que vai junto se o item for excluído (para a confirmação). */
export function getBookTrashSummary(libraryDir: string, folderName: unknown, itemId: unknown): TrashSummary {
  const id = asId(itemId)
  return withBook(libraryDir, folderName, (db, book) => getTrashSummary(db, id, book.languages))
}

/** Manda o item (e o que está dentro dele) para a lixeira. Devolve a marca de data para o Desfazer. */
export function trashBookItem(libraryDir: string, folderName: unknown, itemId: unknown): string {
  const id = asId(itemId)
  return withBook(libraryDir, folderName, (db) => trashItem(db, id))
}

export function restoreBookItem(libraryDir: string, folderName: unknown, itemId: unknown, deletedAt: unknown): void {
  const id = asId(itemId)
  if (typeof deletedAt !== 'string') throw new StructureError('Pedido inválido: falta a data da exclusão.')
  withBook(libraryDir, folderName, (db) => restoreItem(db, id, deletedAt))
}

/** O texto de uma cena, no idioma da árvore. */
export function getBookSceneText(
  libraryDir: string,
  folderName: unknown,
  sceneId: unknown
): { language: Language; doc: RichTextDoc | null; wordCount: number } {
  const id = asId(sceneId)
  return withBook(libraryDir, folderName, (db, book) => {
    const language = structureLanguage(book)
    return { language, ...getSceneText(db, id, language) }
  })
}

/** Grava o texto de uma cena, no idioma da árvore. Devolve as palavras. */
export function saveBookSceneText(libraryDir: string, folderName: unknown, sceneId: unknown, doc: unknown): number {
  const id = asId(sceneId)
  if (!isRichTextDoc(doc)) throw new StructureError('Pedido inválido: o texto não está no formato do editor.')
  return withBook(libraryDir, folderName, (db, book) => saveSceneText(db, id, structureLanguage(book), doc))
}

// O primeiro idioma do livro. Todo livro tem pelo menos um (validateBookInfo exige).
function structureLanguage(book: Book): Language {
  const language = book.languages[0]
  if (!language) throw new StructureError('O livro não tem nenhum idioma definido.')
  return language
}

// Um identificador de item precisa ser um texto não vazio.
function asId(value: unknown): string {
  if (typeof value !== 'string' || value === '') {
    throw new StructureError('Pedido inválido: item da estrutura sem identificador.')
  }
  return value
}
