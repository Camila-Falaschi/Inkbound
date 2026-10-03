import { mkdirSync, rmdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  COVER_COLORS,
  LANGUAGES,
  type BookInfo,
  type BookInfoErrors,
  type CoverColor,
  type CreateBookResult
} from '../../shared/book'
import { getBook } from '../repositories/book-repo'
import { BOOK_FILE_NAME, createBookFile } from '../storage/book-file'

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

  if (Object.keys(errors).length > 0) return { status: 'invalid', errors }

  return {
    status: 'valid',
    info: {
      title,
      author: asTrimmedString(raw['author']),
      genre: asTrimmedString(raw['genre']),
      languages,
      coverColor: coverColor as CoverColor
    }
  }
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

// ---------------------------------------------------------------------------
// Nome da pasta
// ---------------------------------------------------------------------------

// Caracteres que o Windows não aceita em nomes de pasta, mais os de controle.
const INVALID_CHARS = /[<>:"/\\|?*\u0000-\u001F]/g
// Nomes reservados do Windows (antigos nomes de dispositivos), com ou sem extensão.
const RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
// Limite para o caminho completo não ficar comprido demais para o Windows.
const MAX_FOLDER_NAME = 80

/** Transforma o título num nome de pasta válido no Windows, o mais parecido possível. */
export function bookFolderName(title: string): string {
  let name = title.replace(INVALID_CHARS, ' ').replace(/\s+/g, ' ').trim()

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
