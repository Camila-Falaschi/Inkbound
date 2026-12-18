import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Language } from '../../shared/book'
import {
  COMMENT_KINDS,
  type BookComment,
  type BookCommentEntry,
  type CommentEditInput,
  type CommentKind,
  type CommentPlace
} from '../../shared/comments'
import { isRichTextDoc, paragraphNumbers, type RichTextNode } from '../../shared/rich-text'
import {
  getComment,
  insertComment,
  listCommentsIn,
  listCommentsOf,
  markCommentDeleted,
  setCommentResolved,
  undeleteComment,
  updateComment
} from '../repositories/comment-repo'
import { getItem, getText } from '../repositories/manuscript-repo'
import { withBook } from './library-service'
import { StructureError } from './manuscript-service'
import { asId, bookLanguage } from './structure-service'

// Comentários no texto do manuscrito (ver a migração 005 e shared/comments.ts).
// Aqui ficam as regras; o trecho comentado é marcado no próprio texto, pela tela.

/** Tamanho máximo do trecho guardado junto do comentário (o resto do trecho continua no texto). */
const MAX_QUOTE = 400

const NOT_FOUND = 'Comentário não encontrado (talvez já tenha sido excluído).'

// --- Regras, com o livro já aberto -----------------------------------------------------

export function listSceneComments(db: DatabaseSync, sceneId: string, language: Language): BookComment[] {
  return listCommentsOf(db, sceneId, language)
}

/**
 * Os comentários do livro num idioma (tela "Comentários"), cada um com o lugar onde o
 * trecho está no texto salvo. O texto de cada cena é lido uma vez só.
 */
export function listLanguageComments(db: DatabaseSync, language: Language): BookCommentEntry[] {
  const placesByScene = new Map<string, Map<string, CommentPlace>>()
  return listCommentsIn(db, language).map((comment) => {
    let places = placesByScene.get(comment.sceneId)
    if (!places) {
      places = commentPlaces(readDoc(getText(db, comment.sceneId, language)?.body ?? null))
      placesByScene.set(comment.sceneId, places)
    }
    return { ...comment, place: places.get(comment.id) ?? null }
  })
}

/**
 * Onde começa cada trecho comentado de um texto: o parágrafo e quantas letras vêm antes.
 * A marca do comentário fica nos pedaços de texto (ver comment-mark.ts, na tela); vale
 * o primeiro pedaço em que ela aparece.
 */
export function commentPlaces(doc: RichTextNode | null): Map<string, CommentPlace> {
  const places = new Map<string, CommentPlace>()
  let offset = 0

  function visit(node: RichTextNode, paragraph: number) {
    if (typeof node.text === 'string') {
      for (const mark of node.marks ?? []) {
        const id = mark.attrs?.['commentId']
        if (mark.type === 'comment' && typeof id === 'string' && !places.has(id)) places.set(id, { paragraph, offset })
      }
      offset += node.text.length
      return
    }
    if (node.type === 'hardBreak') offset += 1
    for (const child of node.content ?? []) visit(child, paragraph)
  }

  const numbers = paragraphNumbers(doc)
  ;(doc?.content ?? []).forEach((block, index) => {
    visit(block, numbers[index] ?? index + 1)
    offset += 1 // a passagem para o parágrafo seguinte
  })
  return places
}

// O texto gravado de uma cena, ou null se ainda não há texto ou se ele não pôde ser lido
// (aí os comentários aparecem como "fora do texto", sem impedir a lista).
function readDoc(body: string | null): RichTextNode | null {
  if (!body) return null
  try {
    const doc: unknown = JSON.parse(body)
    return isRichTextDoc(doc) ? doc : null
  } catch {
    return null
  }
}

/** Cria um comentário num trecho de uma cena e devolve como ficou gravado. */
export function addComment(
  db: DatabaseSync,
  sceneId: string,
  language: Language,
  input: unknown,
  now = new Date()
): BookComment {
  const item = getItem(db, sceneId)
  if (!item || item.kind !== 'scene') throw new StructureError('Cena não encontrada no livro.')
  const raw = asObject(input)
  const { kind, body } = asCommentEdit(raw)
  const quote = asText(raw['quote']).replace(/\s+/g, ' ').trim()
  const id = randomUUID()
  insertComment(db, { id, sceneId, language, kind, body, quote: Array.from(quote).slice(0, MAX_QUOTE).join('') }, now)
  return readBack(db, id)
}

/** Muda o tipo e o texto de um comentário. */
export function editComment(db: DatabaseSync, id: string, input: unknown, now = new Date()): BookComment {
  const { kind, body } = asCommentEdit(asObject(input))
  if (!updateComment(db, id, kind, body, now)) throw new StructureError(NOT_FOUND)
  return readBack(db, id)
}

/** Resolve (o destaque some do texto) ou reabre um comentário. */
export function resolveComment(db: DatabaseSync, id: string, resolved: boolean, now = new Date()): BookComment {
  if (!setCommentResolved(db, id, resolved ? now.toISOString() : null, now)) throw new StructureError(NOT_FOUND)
  return readBack(db, id)
}

/** Põe um comentário na lixeira. Devolve a data da exclusão, que o Desfazer usa. */
export function trashComment(db: DatabaseSync, id: string, now = new Date()): string {
  const deletedAt = now.toISOString()
  if (!markCommentDeleted(db, id, deletedAt)) throw new StructureError(NOT_FOUND)
  return deletedAt
}

/** Desfaz uma exclusão, se a data for a daquela exclusão. */
export function restoreComment(db: DatabaseSync, id: string, deletedAt: unknown, now = new Date()): void {
  if (typeof deletedAt !== 'string') throw new StructureError('Pedido inválido: exclusão sem data.')
  if (!undeleteComment(db, id, deletedAt, now)) throw new StructureError('Este comentário não está mais na lixeira.')
}

// --- Pedidos da tela (pelo IPC): abrem o livro pela pasta, conferem e fecham ----------

export function listBookComments(libraryDir: string, folderName: unknown, language: unknown): BookCommentEntry[] {
  return withBook(libraryDir, folderName, (db, book) => listLanguageComments(db, bookLanguage(book, language)))
}

export function listBookSceneComments(
  libraryDir: string,
  folderName: unknown,
  language: unknown,
  sceneId: unknown
): BookComment[] {
  const id = asId(sceneId)
  return withBook(libraryDir, folderName, (db, book) => listSceneComments(db, id, bookLanguage(book, language)))
}

export function addBookComment(
  libraryDir: string,
  folderName: unknown,
  language: unknown,
  sceneId: unknown,
  input: unknown
): BookComment {
  const id = asId(sceneId)
  return withBook(libraryDir, folderName, (db, book) => addComment(db, id, bookLanguage(book, language), input))
}

export function editBookComment(libraryDir: string, folderName: unknown, commentId: unknown, input: unknown): BookComment {
  const id = asCommentId(commentId)
  return withBook(libraryDir, folderName, (db) => editComment(db, id, input))
}

export function resolveBookComment(
  libraryDir: string,
  folderName: unknown,
  commentId: unknown,
  resolved: unknown
): BookComment {
  const id = asCommentId(commentId)
  return withBook(libraryDir, folderName, (db) => resolveComment(db, id, resolved === true))
}

export function trashBookComment(libraryDir: string, folderName: unknown, commentId: unknown): string {
  const id = asCommentId(commentId)
  return withBook(libraryDir, folderName, (db) => trashComment(db, id))
}

export function restoreBookComment(
  libraryDir: string,
  folderName: unknown,
  commentId: unknown,
  deletedAt: unknown
): void {
  const id = asCommentId(commentId)
  withBook(libraryDir, folderName, (db) => restoreComment(db, id, deletedAt))
}

// --- Conferências -------------------------------------------------------------------

function readBack(db: DatabaseSync, id: string): BookComment {
  const comment = getComment(db, id)
  if (!comment) throw new Error('O comentário foi gravado, mas não pôde ser lido de volta.')
  return comment
}

// O tipo precisa ser um dos conhecidos; o texto, sem os espaços das pontas, não pode ficar vazio.
function asCommentEdit(raw: Record<string, unknown>): CommentEditInput {
  const kind = COMMENT_KINDS.find((candidate) => candidate === raw['kind']) as CommentKind | undefined
  if (!kind) throw new StructureError('Pedido inválido: tipo de comentário desconhecido.')
  const body = asText(raw['body']).trim()
  if (body === '') throw new StructureError('Escreva o comentário antes de salvar.')
  return { kind, body }
}

function asCommentId(value: unknown): string {
  if (typeof value !== 'string' || value === '') throw new StructureError('Pedido inválido: comentário sem identificador.')
  return value
}

function asObject(value: unknown): Record<string, unknown> {
  return (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}
