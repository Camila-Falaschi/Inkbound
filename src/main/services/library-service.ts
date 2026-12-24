import { existsSync, mkdirSync, readdirSync, rmdirSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import {
  COVER_ARTS,
  COVER_BOTTOMS,
  COVER_COLORS,
  COVER_FRAMES,
  COVER_TOPS,
  LANGUAGES,
  SHELVES,
  type Book,
  type BookInfo,
  type BookOverview,
  type BookInfoErrors,
  type CoverColor,
  type CoverDesign,
  type CreateBookResult,
  type LibraryEntry,
  type SafetyCopyInfo,
  type Synopsis
} from '../../shared/book'
import { getBook, setBookShelf, updateBook } from '../repositories/book-repo'
import { getCoverThumbs, getFrontCoverThumb } from '../repositories/cover-image-repo'
import { getManuscriptStats } from './manuscript-service'
import { BOOK_FILE_NAME, createBookFile, openBookFile } from '../storage/book-file'
import { transaction } from '../storage/database'
import {
  createSafetyCopy,
  listSafetyCopies,
  needsSafetyCopy,
  restoreLatestSafetyCopy
} from '../storage/safety-copy'
import { StorageError } from '../storage/errors'

// Regras da biblioteca: validar os dados de um livro, escolher o nome da pasta
// e criar o livro no disco. A biblioteca é uma pasta com uma subpasta por livro:
//
//   D:\Inkbound\Livros\
//     O Último Dragão\
//       livro.inkbound

// ---------------------------------------------------------------------------
// Validação
// ---------------------------------------------------------------------------

// Os dados chegam da tela pelo IPC. Mesmo sendo o nosso próprio app, eles são
// conferidos aqui, no processo principal: é ele que grava no disco, então é
// ele quem garante que só dado válido chega ao arquivo.
export function validateBookInfo(
  input: unknown
): { status: 'valid'; info: BookInfo } | { status: 'invalid'; errors: BookInfoErrors } {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const errors: BookInfoErrors = {}

  const title = asTrimmedString(raw['title'])
  if (title === '') errors.title = 'O livro precisa de um título.'

  // Mantém só idiomas conhecidos, sem repetição e sempre na mesma ordem (PT, EN).
  const requested = Array.isArray(raw['languages']) ? raw['languages'] : []
  const languages = LANGUAGES.filter((language) => requested.includes(language))
  if (languages.length === 0) errors.languages = 'Escolha pelo menos um idioma.'

  const coverColor = COVER_COLORS.find((color) => color === raw['coverColor'])
  if (!coverColor) errors.coverColor = 'Escolha uma cor para a capa.'

  // Os enfeites da capa (ajuste 22). Sem eles, o livro fica com os que já tem (ou, ao
  // criar, com a combinação padrão); com eles, cada um tem de ser um dos conhecidos.
  const cover = raw['cover'] === undefined ? undefined : validCoverDesign(raw['cover'])
  if (cover === null) errors.cover = 'Escolha os enfeites da capa entre as opções.'

  if (Object.keys(errors).length > 0) return { status: 'invalid', errors }

  return {
    status: 'valid',
    info: {
      title,
      genre: asTrimmedString(raw['genre']),
      languages,
      coverColor: coverColor as CoverColor,
      ...(cover ? { cover } : {}),
      ...(raw['synopsis'] === undefined ? {} : { synopsis: validSynopsis(raw['synopsis']) })
    }
  }
}

/** A sinopse dos idiomas conhecidos, sem os espaços das pontas; o que não for texto fica de fora. */
function validSynopsis(input: unknown): Synopsis {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const synopsis: Synopsis = {}
  for (const language of LANGUAGES) {
    const text = raw[language]
    if (typeof text === 'string') synopsis[language] = text.replace(/\r\n?/g, '\n').trim()
  }
  return synopsis
}

/** Os enfeites, se todos forem conhecidos; null se algum não for. */
function validCoverDesign(input: unknown): CoverDesign | null {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const art = COVER_ARTS.find((option) => option === raw['art'])
  const frame = COVER_FRAMES.find((option) => option === raw['frame'])
  const top = COVER_TOPS.find((option) => option === raw['top'])
  const bottom = COVER_BOTTOMS.find((option) => option === raw['bottom'])
  return art && frame && top && bottom ? { art, frame, top, bottom } : null
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

// ---------------------------------------------------------------------------
// Nome da pasta
// ---------------------------------------------------------------------------

// Caracteres que o Windows não aceita em nomes de pasta, mais os de controle.
// Duas versões: com "g" para substituir todos; sem "g" para só testar.
// (Uma expressão com "g" usada em .test() guarda a posição da última busca
// e pode dar resultados diferentes a cada chamada.)
const INVALID_CHARS = /[<>:"/\\|?*\u0000-\u001F]/g
const HAS_INVALID_CHAR = /[<>:"/\\|?*\u0000-\u001F]/
// Nomes reservados do Windows (antigos nomes de dispositivos), com ou sem extensão.
const RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
// Limite para o caminho completo não ficar comprido demais para o Windows.
const MAX_FOLDER_NAME = 80

/** Transforma o título num nome de pasta válido no Windows, o mais parecido possível. */
export function bookFolderName(title: string): string {
  let name = title.replace(INVALID_CHARS, ' ').replace(/\s+/g, ' ').trim()

  // Sem ponto no começo: a estante e o backup pulam pastas que começam com "."
  // (é assim que a .lixeira fica de fora), então o livro ficaria invisível.
  name = name.replace(/^[. ]+/, '')

  // Array.from separa por caractere de verdade, para não cortar um emoji ao meio.
  name = Array.from(name).slice(0, MAX_FOLDER_NAME).join('')

  // O Windows não aceita nome de pasta terminando em ponto ou espaço.
  name = name.replace(/[. ]+$/, '')

  if (name === '') name = 'Livro sem título'
  if (RESERVED_NAMES.test(name)) name = `${name} (livro)`
  return name
}

// Cria a pasta do livro. Se o nome já estiver em uso, tenta "Nome (2)", "Nome (3)"...
// mkdirSync sem "recursive" falha se a pasta já existir: isso garante que nunca
// usamos a pasta de outro livro, nem se dois pedidos chegarem ao mesmo tempo.
// (No Windows, "O Dragão" e "o dragão" são a mesma pasta, e isso também é tratado.)
function claimBookFolder(libraryDir: string, baseName: string): { folderName: string; folderPath: string } {
  for (let attempt = 1; ; attempt++) {
    const folderName = attempt === 1 ? baseName : `${baseName} (${attempt})`
    const folderPath = join(libraryDir, folderName)
    try {
      mkdirSync(folderPath)
      return { folderName, folderPath }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
  }
}

// ---------------------------------------------------------------------------
// Listar livros
// ---------------------------------------------------------------------------

/**
 * Lê a biblioteca: cada subpasta que tem um livro.inkbound é um livro.
 * Ordem: os editados mais recentemente primeiro; os ilegíveis no fim.
 */
export function listBooks(libraryDir: string): LibraryEntry[] {
  // Antes do primeiro livro, a pasta da biblioteca ainda não existe.
  if (!existsSync(libraryDir)) return []

  const entries: LibraryEntry[] = []
  for (const item of readdirSync(libraryDir, { withFileTypes: true })) {
    // Só pastas; ignora arquivos soltos e pastas ocultas (começando com ".").
    if (!item.isDirectory() || item.name.startsWith('.')) continue

    const filePath = join(libraryDir, item.name, BOOK_FILE_NAME)
    // Uma pasta sem livro.inkbound não é um livro: fica de fora da estante.
    if (!existsSync(filePath)) continue

    entries.push(readEntry(item.name, filePath))
  }

  return entries.sort(compareEntries)
}

// Abre o livro do jeito normal (não "só leitura") e fecha logo em seguida.
// Só leitura deixaria arquivos -wal/-shm vazios ao lado do livro.
function readEntry(folderName: string, filePath: string): LibraryEntry {
  try {
    const db = openBookFile(filePath)
    try {
      const book = getBook(db)
      if (!book) return { status: 'unreadable', folderName, reason: 'O arquivo não tem as informações do livro.' }
      const coverImage = getFrontCoverThumb(db)
      return coverImage ? { status: 'ok', folderName, book, coverImage } : { status: 'ok', folderName, book }
    } finally {
      db.close()
    }
  } catch (error) {
    // Um livro com problema não impede a estante de mostrar os outros.
    // A mensagem curta vai para o cartão; o detalhe completo fica no registro.
    console.warn(`[inkbound] livro ilegível em ${filePath}:`, error)
    return { status: 'unreadable', folderName, reason: unreadableReason(error) }
  }
}

function unreadableReason(error: unknown): string {
  if (error instanceof StorageError) {
    if (error.code === 'corrupt') return 'O arquivo está danificado ou não é um livro do Inkbound.'
    if (error.code === 'too-new') return 'Este livro foi salvo por uma versão mais nova do Inkbound.'
  }
  return `Não foi possível abrir: ${String(error)}`
}

function compareEntries(a: LibraryEntry, b: LibraryEntry): number {
  if (a.status === 'ok' && b.status === 'ok') {
    // Datas ISO 8601 em UTC podem ser comparadas como texto.
    return b.book.updatedAt.localeCompare(a.book.updatedAt)
  }
  if (a.status !== b.status) return a.status === 'ok' ? -1 : 1
  return a.folderName.localeCompare(b.folderName, 'pt-BR')
}

// ---------------------------------------------------------------------------
// Abrir um livro
// ---------------------------------------------------------------------------

/**
 * Caminho do arquivo de um livro a partir do nome da pasta, ou null se o nome
 * não for uma pasta simples dentro da biblioteca.
 *
 * Segurança: o nome vem da tela. Sem esta checagem, um nome como "..\..\Windows"
 * faria o app procurar fora da biblioteca. Por isso só é aceito um nome de
 * pasta simples: sem barras, sem ":", sem "." ou "..".
 */
export function bookFilePath(libraryDir: string, folderName: unknown): string | null {
  if (typeof folderName !== 'string') return null
  if (folderName.trim() === '' || folderName === '.' || folderName === '..') return null
  if (HAS_INVALID_CHAR.test(folderName)) return null
  // O Windows ignora ponto e espaço no fim do nome ("..." viraria a própria biblioteca).
  // O app nunca cria pastas assim (ver bookFolderName), então elas são recusadas.
  if (/[. ]$/.test(folderName)) return null
  return join(libraryDir, folderName, BOOK_FILE_NAME)
}

/**
 * Abre um livro da biblioteca pelo nome da pasta, entrega a conexão e as
 * informações do livro para "work" e fecha o arquivo no fim, mesmo se der erro.
 */
export function withBook<T>(libraryDir: string, folderName: unknown, work: (db: DatabaseSync, book: Book) => T): T {
  const filePath = bookFilePath(libraryDir, folderName)
  if (!filePath) throw new StorageError('not-found', 'Livro não encontrado na biblioteca.')

  const db = openBookFile(filePath)
  try {
    const book = getBook(db)
    if (!book) throw new StorageError('corrupt', 'O arquivo não tem as informações do livro.')
    return work(db, book)
  } finally {
    db.close()
  }
}

/**
 * Lê o que a Visão geral mostra. Lança StorageError se o livro não puder ser aberto.
 * Com "safetyCopy", faz antes uma cópia de segurança, se o livro mudou desde a última.
 */
export function getBookOverview(
  libraryDir: string,
  folderName: unknown,
  /** author: o nome das Configurações, que a Visão geral mostra ("de …"). */
  options: { safetyCopy?: boolean; author?: string } = {}
): BookOverview {
  const filePath = bookFilePath(libraryDir, folderName)
  if (!filePath) throw new StorageError('not-found', 'Livro não encontrado na biblioteca.')

  const db = openBookFile(filePath)
  try {
    if (options.safetyCopy && needsSafetyCopy(filePath)) {
      createSafetyCopy(db, filePath, 'abertura')
    }
    const book = getBook(db)
    if (!book) throw new StorageError('corrupt', 'O arquivo não tem as informações do livro.')
    return {
      folderName: folderName as string,
      book,
      stats: getManuscriptStats(db, book.languages),
      author: options.author ?? '',
      coverImages: getCoverThumbs(db)
    }
  } finally {
    db.close()
  }
}

// ---------------------------------------------------------------------------
// Editar as informações de um livro
// ---------------------------------------------------------------------------

/**
 * Salva título, gênero, idiomas, sinopse, cor e enfeites da capa.
 * A pasta do livro NÃO é renomeada quando o título muda: o nome da pasta é a
 * identidade do livro na biblioteca, e mudá-lo à toa complicaria backups e atalhos.
 */
export function updateBookInfo(
  libraryDir: string,
  folderName: unknown,
  input: unknown,
  now = new Date()
): { status: 'saved'; book: Book } | { status: 'invalid'; errors: BookInfoErrors } {
  const validation = validateBookInfo(input)
  if (validation.status === 'invalid') return validation

  const filePath = bookFilePath(libraryDir, folderName)
  if (!filePath) throw new StorageError('not-found', 'Livro não encontrado na biblioteca.')

  // Atenção para quando existir o manuscrito: tirar um idioma não pode apagar
  // em silêncio o texto daquela versão. Hoje ainda não há texto, então é seguro.
  const db = openBookFile(filePath)
  try {
    transaction(db, () => updateBook(db, validation.info, now))
    const book = getBook(db)
    if (!book) throw new StorageError('corrupt', 'O arquivo não tem as informações do livro.')
    return { status: 'saved', book }
  } finally {
    db.close()
  }
}

/**
 * Põe o livro em outra estante de Meus livros (V4): Em andamento, Concluídos ou Arquivados.
 * A estante vem da tela e é conferida aqui. A data de edição não muda (ver setBookShelf).
 */
export function moveBookToShelf(libraryDir: string, folderName: unknown, shelf: unknown): Book {
  const target = SHELVES.find((name) => name === shelf)
  if (!target) throw new Error(`Estante desconhecida: ${String(shelf)}`)

  const filePath = bookFilePath(libraryDir, folderName)
  if (!filePath) throw new StorageError('not-found', 'Livro não encontrado na biblioteca.')

  const db = openBookFile(filePath)
  try {
    setBookShelf(db, target)
    const book = getBook(db)
    if (!book) throw new StorageError('corrupt', 'O arquivo não tem as informações do livro.')
    return book
  } finally {
    db.close()
  }
}

// ---------------------------------------------------------------------------
// Cópias de segurança de um livro
// ---------------------------------------------------------------------------

/** Quantas cópias de segurança o livro tem e de quando é a mais recente. */
export function getSafetyCopyInfo(libraryDir: string, folderName: unknown): SafetyCopyInfo {
  const filePath = bookFilePath(libraryDir, folderName)
  if (!filePath) throw new StorageError('not-found', 'Livro não encontrado na biblioteca.')
  const copies = listSafetyCopies(filePath)
  return { count: copies.length, latestAt: copies[0]?.createdAt.toISOString() ?? null }
}

/** Troca o arquivo do livro pela cópia íntegra mais recente. Devolve a data da cópia usada. */
export function restoreFromSafetyCopy(libraryDir: string, folderName: unknown): string {
  const filePath = bookFilePath(libraryDir, folderName)
  if (!filePath) throw new StorageError('not-found', 'Livro não encontrado na biblioteca.')

  const copy = restoreLatestSafetyCopy(filePath)
  // Confere que o livro restaurado abre de verdade antes de dizer que deu certo.
  openBookFile(filePath).close()
  return copy.createdAt.toISOString()
}

// ---------------------------------------------------------------------------
// Criar livro
// ---------------------------------------------------------------------------

export function createBook(libraryDir: string, input: unknown, now = new Date()): CreateBookResult {
  const validation = validateBookInfo(input)
  if (validation.status === 'invalid') return validation

  // Na primeira vez, a pasta da biblioteca ainda não existe.
  mkdirSync(libraryDir, { recursive: true })

  const { folderName, folderPath } = claimBookFolder(libraryDir, bookFolderName(validation.info.title))
  try {
    const db = createBookFile(join(folderPath, BOOK_FILE_NAME), validation.info, now)
    try {
      const book = getBook(db)
      if (!book) throw new Error('O livro foi criado, mas não pôde ser lido de volta.')
      return { status: 'created', book, folderName }
    } finally {
      db.close()
    }
  } catch (error) {
    // Não deixa uma pasta vazia para trás. rmdirSync só apaga pasta vazia:
    // se por algum motivo houver algo dentro, ela fica e nada é perdido.
    try {
      rmdirSync(folderPath)
    } catch {
      // ignora: o erro que importa é o original
    }
    throw error
  }
}
