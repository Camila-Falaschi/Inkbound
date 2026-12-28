import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { Book, Language } from '../../shared/book'
import { fullName } from '../../shared/guild'
import {
  fragmentLine,
  FRAGMENT_KIND_LABELS,
  inspirationList,
  questLongDate,
  SEED_SIZE_LABELS,
  seedName
} from '../../shared/labels'
import { isRichTextDoc } from '../../shared/rich-text'
import { getCoverImage } from '../repositories/cover-image-repo'
import { getIllustrationImage, listIllustrationRows } from '../repositories/illustration-repo'
import { listGuildNames } from '../repositories/guild-repo'
import { listFragments, listSeedsOnBoard, listTags } from '../repositories/library-data-repo'
import { getSeedStoryRow } from '../repositories/seed-story-repo'
import { bookFolderName } from './library-service'
import {
  docToMarkdown,
  exportBookMarkdown,
  exportBrainstormMarkdown,
  exportCharactersMarkdown,
  exportNotesMarkdown,
  exportPlacesMarkdown,
  exportTimelineMarkdown,
  type BookWithAuthor
} from './markdown-export'
import { exportBookPdfs, type PdfFonts } from './pdf-export'

// Cópia legível: os livros em arquivos comuns, para ler sem o Inkbound (no backup,
// a pasta "Para ler"): texto simples (.txt) e PDF (ver pdf-export.ts).
//
//   Para ler\
//     O Último Dragão\
//       O Último Dragão (PT).txt
//       O Último Dragão (EN).txt
//       O Último Dragão (PT).pdf
//       O Último Dragão (EN).pdf
//       Sinopse (PT).txt (só nos idiomas em que ela escreveu uma)
//       Notas, personagens e linha do tempo.txt
//       Ilustrações\Mapa de Arken.jpg
//       Capa.jpg e Contracapa.jpg (só as que ela subiu)
//     Stories Board e Commonplace.txt
//
// O texto de cada .txt é o mesmo do Markdown do backup (mesma ordem, mesmos títulos,
// mesmas regras), só que sem as marcas: markdownToText tira "#", "*", "<u>" e as barras
// de proteção. Assim os dois nunca contam histórias diferentes.
//
// Os arquivos saem em UTF-8 com BOM e com as quebras de linha do Windows (CRLF): é o
// jeito de abrir certo, com acentos, em qualquer Bloco de Notas.

/** O código de cada idioma no nome do arquivo: "O Último Dragão (PT).txt". */
export const LANGUAGE_CODES: Record<Language, string> = { 'pt-BR': 'PT', 'en-US': 'EN', 'it-IT': 'IT' }

/** O arquivo com personagens, linha do tempo, lugares, notas e Brainstorm de um livro. */
export const NOTES_FILE_NAME = 'Notas, personagens e linha do tempo.txt'

/** A pasta com as imagens das ilustrações, dentro da pasta do livro. */
export const ILLUSTRATIONS_DIR_NAME = 'Ilustrações'

/** O arquivo com o Stories Board (as seeds e os contos) e o Commonplace. */
export const LIBRARY_TEXT_FILE_NAME = 'Stories Board e Commonplace.txt'

const UNREADABLE = '[Este texto não pôde ser lido.]'

// ---------------------------------------------------------------------------
// Do Markdown do Inkbound para texto simples
// ---------------------------------------------------------------------------

/**
 * O Markdown que o próprio Inkbound escreve (markdown-export.ts), em texto simples:
 * - "## Capítulo 1 · O Começo" vira só "Capítulo 1 · O Começo", com uma linha em
 *   branco a mais antes (duas no total), para separar bem os capítulos;
 * - "**", "*", "<u>" e "</u>" somem (o negrito e o itálico não existem num .txt);
 * - "\*", "\[", "\#"... voltam a ser "*", "[", "#" (a barra só protegia o caractere);
 * - a barra no fim da linha (quebra de linha feita com Shift+Enter) some, e a linha
 *   continua quebrada.
 * Funciona porque o Markdown do Inkbound sempre protege com a barra o "*", o "<" e o
 * "#" escritos no texto: um "*" sem barra é sempre negrito ou itálico.
 */
export function markdownToText(markdown: string): string {
  const lines: string[] = []
  for (const line of markdown.split('\n')) {
    const heading = /^#{1,6} (.*)$/.exec(line)
    if (heading) {
      if (lines.length > 0) lines.push('') // a linha em branco a mais antes do título
      lines.push(plainLine(heading[1] ?? ''))
    } else {
      lines.push(plainLine(line))
    }
  }
  return lines.join('\n').trim() + '\n'
}

/** Uma linha do Markdown sem as marcas e sem as barras de proteção. */
function plainLine(line: string): string {
  let out = ''
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '\\') {
      // Barra + caractere = o caractere. Barra no fim da linha = quebra de linha: some.
      out += line[i + 1] ?? ''
      i++
    } else if (char === '*') {
      // negrito ou itálico: some
    } else if (line.startsWith('<u>', i)) {
      i += '<u>'.length - 1
    } else if (line.startsWith('</u>', i)) {
      i += '</u>'.length - 1
    } else {
      out += char
    }
  }
  return out
}

/**
 * O texto como o Bloco de Notas gosta: o BOM do UTF-8 no começo (assim os acentos
 * nunca viram "Ã©") e CRLF em cada quebra de linha.
 */
export function windowsText(text: string): string {
  return '﻿' + text.replace(/\r\n?/g, '\n').replace(/\n/g, '\r\n')
}

// Blocos de texto, com o mesmo espaçamento do markdownToText: uma linha em branco
// entre blocos e duas antes de cada título.
interface TextBlock {
  text: string
  heading?: boolean
}

function joinBlocks(blocks: TextBlock[]): string {
  return blocks.map((block, index) => (block.heading && index > 0 ? '\n' : '') + block.text).join('\n\n') + '\n'
}

// ---------------------------------------------------------------------------
// Um livro
// ---------------------------------------------------------------------------

/** O livro inteiro em texto simples, um por idioma do livro (o texto que não pôde ser lido vira um aviso). */
export function exportBookText(db: DatabaseSync, book: BookWithAuthor): { language: Language; text: string }[] {
  return exportBookMarkdown(db, book).map(({ language, markdown }) => ({ language, text: markdownToText(markdown) }))
}

/** A sinopse de cada idioma do livro que tem uma (ajuste 26). Fica fora do PDF, a pedido dela. */
export function exportSynopsisText(book: Book): { language: Language; text: string }[] {
  return book.languages.flatMap((language) => {
    const text = book.synopsis[language]
    return text ? [{ language, text: `${book.title} — Sinopse\n\n${text}\n` }] : []
  })
}

/**
 * Personagens, linha do tempo, lugares, notas e Brainstorm do livro num texto só, cada
 * parte com o seu título ("O Último Dragão — Personagens"); null se o livro não tem nada disso.
 */
export function exportBookNotesText(db: DatabaseSync, book: Book): string | null {
  const parts = [
    exportCharactersMarkdown(db, book),
    exportTimelineMarkdown(db, book),
    exportPlacesMarkdown(db, book),
    exportNotesMarkdown(db, book),
    exportBrainstormMarkdown(db, book)
  ].filter((markdown): markdown is string => markdown !== null)
  if (parts.length === 0) return null
  // Duas linhas em branco entre as partes, como antes de um capítulo.
  return parts.map((markdown) => markdownToText(markdown).trimEnd()).join('\n\n\n') + '\n'
}

/** As imagens das ilustrações (fora da lixeira), com um nome de arquivo para cada. */
export function illustrationFiles(db: DatabaseSync): { fileName: string; data: Uint8Array }[] {
  const files: { fileName: string; data: Uint8Array }[] = []
  const used = new Set<string>()
  for (const illustration of listIllustrationRows(db)) {
    const image = getIllustrationImage(db, illustration.id)
    if (!image) continue
    // O nome da ilustração (o mesmo do "[Ilustração: Mapa de Arken]" no texto), sem os
    // caracteres que o Windows recusa; nomes repetidos ganham "(2)", "(3)"...
    const base = illustration.name.trim() ? bookFolderName(illustration.name) : 'Ilustração'
    const extension = IMAGE_EXTENSIONS[image.type] ?? image.type.replace(/^image\//, '')
    let fileName = `${base}.${extension}`
    for (let attempt = 2; used.has(fileName.toLowerCase()); attempt++) fileName = `${base} (${attempt}).${extension}`
    used.add(fileName.toLowerCase())
    files.push({ fileName, data: image.data })
  }
  return files
}

const IMAGE_EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png' }

/** A imagem da capa e a da contracapa (as que ela subiu), com o nome do arquivo de cada. */
export function coverFiles(db: DatabaseSync): { fileName: string; data: Uint8Array }[] {
  const files: { fileName: string; data: Uint8Array }[] = []
  for (const [side, name] of [
    ['front', 'Capa'],
    ['back', 'Contracapa']
  ] as const) {
    const image = getCoverImage(db, side)
    if (image) files.push({ fileName: `${name}.${IMAGE_EXTENSIONS[image.type] ?? 'jpg'}`, data: image.data })
  }
  return files
}

/**
 * Grava a cópia legível de um livro na pasta "bookDir" e devolve os arquivos gravados
 * (com "Ilustrações\" na frente das imagens). "folderName" dá o nome dos arquivos
 * ("O Último Dragão (PT).pdf"). Usada pelo backup (em "Para ler\O Último Dragão") e
 * pelo "Salvar uma cópia para ler…" (readable-copy-service.ts).
 * Os PDFs vêm por último: se um deles falhar, os .txt e as imagens já estão lá.
 */
export async function writeReadableBook(
  db: DatabaseSync,
  book: BookWithAuthor,
  folderName: string,
  bookDir: string,
  fonts: PdfFonts
): Promise<string[]> {
  mkdirSync(bookDir, { recursive: true })
  const written: string[] = []
  const writeText = (fileName: string, text: string) => {
    writeFileSync(join(bookDir, fileName), windowsText(text), 'utf8')
    written.push(fileName)
  }

  for (const { language, text } of exportBookText(db, book)) {
    writeText(`${folderName} (${LANGUAGE_CODES[language]}).txt`, text)
  }
  for (const { language, text } of exportSynopsisText(book)) {
    writeText(`Sinopse (${LANGUAGE_CODES[language]}).txt`, text)
  }
  const notes = exportBookNotesText(db, book)
  if (notes) writeText(NOTES_FILE_NAME, notes)

  const images = illustrationFiles(db)
  if (images.length > 0) {
    mkdirSync(join(bookDir, ILLUSTRATIONS_DIR_NAME))
    for (const { fileName, data } of images) {
      writeFileSync(join(bookDir, ILLUSTRATIONS_DIR_NAME, fileName), data)
      written.push(`${ILLUSTRATIONS_DIR_NAME}\\${fileName}`)
    }
  }
  for (const { fileName, data } of coverFiles(db)) {
    writeFileSync(join(bookDir, fileName), data)
    written.push(fileName)
  }

  for (const { language, pdf } of await exportBookPdfs(db, book, fonts)) {
    const fileName = `${folderName} (${LANGUAGE_CODES[language]}).pdf`
    writeFileSync(join(bookDir, fileName), pdf)
    written.push(fileName)
  }
  return written
}

// ---------------------------------------------------------------------------
// Stories Board e Commonplace (o banco da biblioteca)
// ---------------------------------------------------------------------------

/**
 * O quadro (as seeds, na ordem do quadro, cada uma com os fragmentos anexados e o conto,
 * se já começou) e o Commonplace (os fragmentos, os mais novos primeiro) num texto só.
 */
export function exportLibraryText(db: DatabaseSync): string {
  const blocks: TextBlock[] = [
    { text: 'Stories Board e Commonplace', heading: true },
    { text: 'Stories Board', heading: true }
  ]

  const seeds = listSeedsOnBoard(db)
  if (seeds.length === 0) blocks.push({ text: 'O quadro está vazio.' })
  for (const seed of seeds) {
    // "Quest de 12 de dezembro de 2026 · O Mapa Mentiroso": a data da quest, como no aviso.
    blocks.push({ text: `Quest de ${questLongDate(seed.createdAt, { alwaysYear: true })} · ${seedName(seed)}`, heading: true })
    // "Conto" (o tamanho)
    blocks.push({ text: seed.size ? SEED_SIZE_LABELS[seed.size] : 'Tamanho ainda não decidido' })
    if (seed.premise.trim()) blocks.push({ text: seed.premise.trim() })
    const inspirations = inspirationList(seed.inspiration)
    if (inspirations.length === 1) blocks.push({ text: `Inspiração: ${inspirations[0]}` })
    if (inspirations.length > 1) blocks.push({ text: ['Inspirações:', ...inspirations.map((line) => `- ${line}`)].join('\n') })
    if (seed.fragments.length > 0) {
      blocks.push({ text: ['Fragmentos anexados:', ...seed.fragments.map((f) => `- ${fragmentLine(f)}`)].join('\n') })
    }
    blocks.push(...storyBlocks(db, seed.id))
  }

  blocks.push({ text: 'Commonplace', heading: true })
  const fragments = listFragments(db)
  const tagNames = new Map(listTags(db).map((tag) => [tag.id, tag.name]))
  if (fragments.length === 0) blocks.push({ text: 'Ainda não há fragmentos.' })
  for (const fragment of fragments) {
    // "Citação · Poemas" (o tipo e as tags); embaixo, o título, se houver, e
    // "A esperança… — Emily Dickinson"
    const head = [FRAGMENT_KIND_LABELS[fragment.kind], ...fragment.tagIds.map((id) => tagNames.get(id) ?? '')].join(' · ')
    blocks.push({ text: [head, fragment.title, fragmentLine(fragment)].filter((line) => line !== '').join('\n') })
  }

  // A Guild (ajuste 43) só aparece quando há nomes.
  const names = listGuildNames(db).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  if (names.length > 0) blocks.push({ text: 'Guild', heading: true })
  for (const name of names) {
    const origins = name.origins.map(({ origin, meaning, link }) =>
      [origin || 'Sem origem', meaning].filter(Boolean).join(': ') + (link ? ` (${link})` : '')
    )
    blocks.push({ text: [fullName(name), ...origins, name.note].filter((line) => line !== '').join('\n') })
  }

  return joinBlocks(blocks)
}

/** O conto de uma seed ("Conto: O Faroleiro" e o texto), se já tem texto. */
function storyBlocks(db: DatabaseSync, seedId: string): TextBlock[] {
  const row = getSeedStoryRow(db, seedId)
  if (!row || row.body === null) return []
  let doc: unknown
  try {
    doc = JSON.parse(row.body)
  } catch {
    doc = null
  }
  const label: TextBlock = { text: row.title ? `Conto: ${row.title}` : 'Conto:' }
  if (!isRichTextDoc(doc)) return [label, { text: UNREADABLE }]
  const text = markdownToText(docToMarkdown(doc)).trim()
  return text ? [label, { text }] : []
}
