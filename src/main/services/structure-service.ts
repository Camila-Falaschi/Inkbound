import type { Book, Language } from '../../shared/book'
import type { SceneHistory, StructureNode, TrashEntry, TrashSummary } from '../../shared/manuscript'
import { isRichTextDoc, type RichTextDoc } from '../../shared/rich-text'
import { withBook } from './library-service'
import {
  addChapter,
  addPart,
  addScene,
  getSceneHistory,
  getSceneText,
  getSceneVersion,
  getStructure,
  getTrashSummary,
  listTrash,
  moveItem,
  nameCurrentVersion,
  renameItem,
  restoreItem,
  restoreSceneVersion,
  saveSceneText,
  StructureError,
  trashItem
} from './manuscript-service'

// Pedidos da árvore ESTRUTURA que chegam da tela pelo IPC.
// Cada função abre o livro pelo nome da pasta, confere os dados recebidos
// (eles vêm da tela, então chegam como "unknown"), chama a regra do
// manuscript-service e fecha o livro.
//
// Idioma: a tela escolhe (Português ou English) e manda em cada pedido de títulos
// e de texto. Ele precisa ser um dos idiomas do livro. As duas versões são
// independentes: gravar num idioma nunca muda o outro.

/** A árvore com títulos e palavras de um idioma. */
export function getBookStructure(libraryDir: string, folderName: unknown, language: unknown): StructureNode[] {
  return withBook(libraryDir, folderName, (db, book) => getStructure(db, bookLanguage(book, language)))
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

/** Título de um item num idioma. */
export function renameBookItem(
  libraryDir: string,
  folderName: unknown,
  language: unknown,
  itemId: unknown,
  title: unknown
): void {
  const id = asId(itemId)
  if (typeof title !== 'string') throw new StructureError('Pedido inválido: o título precisa ser um texto.')
  withBook(libraryDir, folderName, (db, book) => renameItem(db, id, bookLanguage(book, language), title))
}

export function moveBookItem(libraryDir: string, folderName: unknown, itemId: unknown, direction: unknown): void {
  const id = asId(itemId)
  if (direction !== 'up' && direction !== 'down') {
    throw new StructureError('Pedido inválido: a direção precisa ser "up" ou "down".')
  }
  withBook(libraryDir, folderName, (db) => moveItem(db, id, direction))
}

/** A lixeira do livro (tela Lixeira), com títulos e primeiras palavras num idioma. */
export function listBookTrash(libraryDir: string, folderName: unknown, language: unknown): TrashEntry[] {
  return withBook(libraryDir, folderName, (db, book) => listTrash(db, bookLanguage(book, language), book.languages))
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

/** O texto de uma cena num idioma. */
export function getBookSceneText(
  libraryDir: string,
  folderName: unknown,
  language: unknown,
  sceneId: unknown
): { doc: RichTextDoc | null; wordCount: number } {
  const id = asId(sceneId)
  return withBook(libraryDir, folderName, (db, book) => getSceneText(db, id, bookLanguage(book, language)))
}

/** Grava o texto de uma cena num idioma. Devolve as palavras. */
export function saveBookSceneText(
  libraryDir: string,
  folderName: unknown,
  language: unknown,
  sceneId: unknown,
  doc: unknown
): number {
  const id = asId(sceneId)
  if (!isRichTextDoc(doc)) throw new StructureError('Pedido inválido: o texto não está no formato do editor.')
  return withBook(libraryDir, folderName, (db, book) => saveSceneText(db, id, bookLanguage(book, language), doc))
}

/** O histórico de versões de um texto (cena, num idioma). */
export function getBookSceneHistory(
  libraryDir: string,
  folderName: unknown,
  language: unknown,
  sceneId: unknown
): SceneHistory {
  const id = asId(sceneId)
  return withBook(libraryDir, folderName, (db, book) => getSceneHistory(db, id, bookLanguage(book, language)))
}

/** O texto de uma versão guardada. */
export function getBookSceneVersion(
  libraryDir: string,
  folderName: unknown,
  language: unknown,
  sceneId: unknown,
  versionId: unknown
): RichTextDoc {
  const id = asId(sceneId)
  const version = asVersionId(versionId)
  return withBook(libraryDir, folderName, (db, book) => getSceneVersion(db, id, bookLanguage(book, language), version))
}

/** Guarda o texto atual como uma versão com nome. */
export function nameBookSceneVersion(
  libraryDir: string,
  folderName: unknown,
  language: unknown,
  sceneId: unknown,
  name: unknown
): void {
  const id = asId(sceneId)
  if (typeof name !== 'string') throw new StructureError('Pedido inválido: o nome da versão precisa ser um texto.')
  withBook(libraryDir, folderName, (db, book) => nameCurrentVersion(db, id, bookLanguage(book, language), name))
}

/** Volta o texto para uma versão guardada (o atual vira "Antes de restaurar"). */
export function restoreBookSceneVersion(
  libraryDir: string,
  folderName: unknown,
  language: unknown,
  sceneId: unknown,
  versionId: unknown
): void {
  const id = asId(sceneId)
  const version = asVersionId(versionId)
  withBook(libraryDir, folderName, (db, book) => restoreSceneVersion(db, id, bookLanguage(book, language), version))
}

// O número de uma versão precisa ser um inteiro positivo.
function asVersionId(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new StructureError('Pedido inválido: versão sem identificador.')
  }
  return value
}

// O idioma pedido pela tela, se for um dos idiomas do livro. Um idioma que saiu
// do livro não recebe texto novo (o texto antigo dele continua guardado).
export function bookLanguage(book: Book, language: unknown): Language {
  const found = book.languages.find((candidate) => candidate === language)
  if (!found) throw new StructureError('Este livro não tem o idioma pedido.')
  return found
}

// Um identificador de item precisa ser um texto não vazio.
export function asId(value: unknown): string {
  if (typeof value !== 'string' || value === '') {
    throw new StructureError('Pedido inválido: item da estrutura sem identificador.')
  }
  return value
}
