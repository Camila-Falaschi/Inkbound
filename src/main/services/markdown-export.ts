import type { DatabaseSync } from 'node:sqlite'
import type { Book, Language } from '../../shared/book'
import { characterName, compareCharacters } from '../../shared/characters'
import { illustrationsAt, type IllustrationDisplay } from '../../shared/illustrations'
import { comparePlaces, placeName } from '../../shared/places'
import { eventTitle, yearText } from '../../shared/timeline'
import { inspirationList, paperLabel, seedName } from '../../shared/labels'
import type { StructureNode } from '../../shared/manuscript'
import { docPlainText, isRichTextDoc, SEPARATOR_LINE, TOPIC, type RichTextDoc, type RichTextNode } from '../../shared/rich-text'
import { listCharacterRows } from '../repositories/character-repo'
import { listIllustrationRows } from '../repositories/illustration-repo'
import { listSeedsOnBoard } from '../repositories/library-data-repo'
import { listNoteRows } from '../repositories/note-repo'
import { listPlaceRows } from '../repositories/place-repo'
import { getStoryStartYear, getYearWord, listEventRows } from '../repositories/timeline-repo'
import { getSeedStoryRow } from '../repositories/seed-story-repo'
import { getBrainstorm } from './brainstorm-service'
import { getSceneText, getStructure } from './manuscript-service'

// Cópia em Markdown de um livro, para o backup: um arquivo por idioma, que abre
// em qualquer programa (Bloco de Notas, Word, Obsidian...) mesmo sem o Inkbound.
//
//   # O Último Dragão
//   *Camila*
//   ## Parte I · A Partida
//   ### Capítulo 1 · O Começo
//   Texto, parágrafo por parágrafo, com **negrito**, *itálico* e <u>sublinhado</u>.
//
// Os rótulos seguem o idioma do texto ("Capítulo 1" / "Chapter 1"), como na folha.
// Cenas só aparecem quando o capítulo tem mais de uma (como na árvore).
// Partes, capítulos e cenas na lixeira ficam de fora.
// As ilustrações viram "\[Ilustração: Mapa de Arken\]" no lugar delas (no começo do livro,
// ou depois do capítulo ou da cena), com a legenda do idioma embaixo quando aparece.
// O Brainstorm (sem idioma) vira um arquivo à parte: "# O Último Dragão — Brainstorm".
// Os contos do Stories Board também (ver exportSeedStoriesMarkdown, no fim).

/** Texto de uma cena: o documento, null (ainda sem texto) ou "unreadable" (não deu para ler). */
export type SceneTextForExport = RichTextDoc | null | 'unreadable'

/**
 * O livro com o nome do autor das Configurações (ajuste 5): o nome é um só para todos os
 * livros e não fica mais no arquivo do livro. É o que as cópias para ler recebem.
 */
export type BookWithAuthor = Book & { author: string }

export interface BookForExport {
  title: string
  author: string
  language: Language
  nodes: StructureNode[]
  textOf(sceneId: string): SceneTextForExport
  /** As ilustrações do livro (fora da lixeira); sem elas, nenhuma aparece. */
  illustrations?: IllustrationForExport[]
}

/**
 * Uma ilustração para a cópia do livro: o lugar, a ordem, o nome e a legenda que aparece
 * ('' = nenhuma). O id serve para o PDF buscar a imagem.
 */
export interface IllustrationForExport {
  id?: string
  /** O jeito escolhido na tela Ilustrações (no PDF: largura toda, ou menor e centralizada). */
  display?: IllustrationDisplay
  name: string
  afterId: string | null
  position: number
  createdAt: string
  caption: string
}

/**
 * Um pedaço do livro, na ordem em que aparece. O Markdown, o .txt e o PDF saem todos
 * desta mesma lista (bookBlocks), então nunca contam o livro em ordens diferentes.
 * - heading: o título de uma parte, capítulo ou cena ("Capítulo 1" + "O Começo"); level é
 *   o nível no Markdown: partes e capítulos soltos são 2 ("##"), o que está dentro, um a mais.
 * - text: o texto de uma cena, no formato do editor.
 * - unreadable: o texto de uma cena que não pôde ser lido.
 * - illustration: uma ilustração, no lugar dela.
 */
export type BookBlock =
  | { kind: 'heading'; itemKind: StructureNode['kind']; level: number; label: string; title: string }
  | { kind: 'text'; doc: RichTextDoc }
  | { kind: 'unreadable' }
  | { kind: 'illustration'; illustration: IllustrationForExport }

/** O caminho pelo livro: títulos, textos e ilustrações, na ordem (sem o título do livro). */
export function bookBlocks(book: BookForExport): BookBlock[] {
  const blocks: BookBlock[] = []

  // As ilustrações de um lugar (null = começo do livro), na ordem delas.
  function addIllustrations(afterId: string | null) {
    for (const illustration of illustrationsAt(book.illustrations ?? [], afterId)) {
      blocks.push({ kind: 'illustration', illustration })
    }
  }
  function addHeading(node: StructureNode, level: number) {
    blocks.push({ kind: 'heading', itemKind: node.kind, level, label: paperLabel(node, book.language), title: node.title })
  }
  addIllustrations(null)

  function addItem(node: StructureNode, level: number) {
    if (node.kind === 'scene') {
      const text = book.textOf(node.id)
      if (text === 'unreadable') blocks.push({ kind: 'unreadable' })
      else if (text) blocks.push({ kind: 'text', doc: text })
      addIllustrations(node.id)
      return
    }
    addHeading(node, level)

    if (node.kind === 'chapter' && node.children.length > 1) {
      // Capítulo dividido em cenas: cada cena com o próprio título.
      for (const scene of node.children) {
        addHeading(scene, level + 1)
        addItem(scene, level + 1)
      }
    } else {
      for (const child of node.children) addItem(child, level + 1)
    }
    addIllustrations(node.id)
  }

  for (const node of book.nodes) addItem(node, 2)
  return blocks
}

/** "Ilustração" no idioma do texto (no Markdown e no .txt: "[Ilustração: Mapa de Arken]"). */
export const ILLUSTRATION_WORD: Record<Language, string> = {
  'pt-BR': 'Ilustração',
  'en-US': 'Illustration',
  'it-IT': 'Illustrazione'
}

const UNREADABLE = '\\[Este texto não pôde ser lido.\\]'

/** O livro inteiro, num idioma, em Markdown. */
export function bookToMarkdown(book: BookForExport): string {
  const out: string[] = [`# ${escapeHeading(book.title)}`]
  if (book.author.trim()) out.push(`*${escapeInline(book.author.trim())}*`)

  for (const block of bookBlocks(book)) {
    switch (block.kind) {
      case 'heading': {
        // "## Capítulo 1 · O Começo", ou só "## Capítulo 1" sem título.
        const text = block.title ? `${block.label} · ${escapeHeading(block.title)}` : block.label
        out.push(`${'#'.repeat(block.level)} ${text}`)
        break
      }
      case 'text':
        out.push(...docToBlocks(block.doc))
        break
      case 'unreadable':
        out.push(UNREADABLE)
        break
      case 'illustration': {
        // "\[Ilustração: nome\]" e, embaixo, a legenda em itálico.
        const name = block.illustration.name.trim()
        const word = ILLUSTRATION_WORD[book.language]
        out.push(name ? `\\[${word}: ${escapeInline(name)}\\]` : `\\[${word}\\]`)
        const caption = block.illustration.caption.replace(/\s+/g, ' ').trim()
        if (caption) out.push(`*${escapeInline(caption)}*`)
        break
      }
    }
  }
  return out.join('\n\n') + '\n'
}

/**
 * O texto do editor em Markdown: um bloco por parágrafo (parágrafos vazios ficam de fora).
 * A linha que separa ideias (os cinco hífens) vira "---", a linha do Markdown; no .txt
 * ela continua "---". Um "---" escrito como texto não se confunde com ela: ganha a barra
 * na frente (ver protectLineStart). O título de um tema do Brainstorm vira "## Título".
 */
export function docToMarkdown(doc: RichTextNode): string {
  return docToBlocks(doc).join('\n\n')
}

function docToBlocks(doc: RichTextNode): string[] {
  return (doc.content ?? [])
    .map((block) => {
      if (block.type === SEPARATOR_LINE) return '---'
      return block.type === TOPIC ? topicToMarkdown(block) : paragraphToMarkdown(block.content ?? [])
    })
    .filter((block) => block.trim() !== '')
}

// Um título do Markdown cabe numa linha só, e a formatação dele já é a do título.
function topicToMarkdown(topic: RichTextNode): string {
  const title = docPlainText({ type: 'doc', content: [topic] }).replace(/\s+/g, ' ')
  return title === '' ? '' : `## ${escapeHeading(title)}`
}

// Ordem fixa das marcas: negrito por fora, itálico, sublinhado por dentro.
// Assim, "abrir" e "fechar" sempre se encaixam: **negrito *e itálico***.
const MARKS = ['bold', 'italic', 'underline'] as const
type Mark = (typeof MARKS)[number]
const OPEN: Record<Mark, string> = { bold: '**', italic: '*', underline: '<u>' }
const CLOSE: Record<Mark, string> = { bold: '**', italic: '*', underline: '</u>' }

/**
 * Um parágrafo em Markdown. As marcas abertas ficam numa pilha: quando um trecho
 * tem marcas diferentes do anterior, fecha o que precisa e abre o que falta.
 * No Markdown, "**" não pode vir colado a um espaço do lado de dentro
 * ("** palavra**" não vira negrito): os espaços ficam do lado de fora.
 */
function paragraphToMarkdown(inline: RichTextNode[]): string {
  let out = ''
  let open: Mark[] = []

  function closeFrom(index: number) {
    const trailing = out.match(/\s*$/)?.[0] ?? ''
    out = out.slice(0, out.length - trailing.length)
    for (const mark of open.slice(index).reverse()) out += CLOSE[mark]
    out += trailing
    open = open.slice(0, index)
  }

  for (const node of inline) {
    if (node.type === 'hardBreak') {
      closeFrom(0)
      out += '\\\n' // quebra de linha (Shift+Enter): barra invertida no fim da linha
      continue
    }
    const text = escapeInline(node.text ?? '')
    if (text === '') continue
    // Trecho só com espaços: segue com as marcas que já estão abertas.
    const wanted = text.trim() === '' ? open : MARKS.filter((mark) => node.marks?.some((m) => m.type === mark))

    let same = 0
    while (same < open.length && same < wanted.length && open[same] === wanted[same]) same++
    if (same === open.length && same === wanted.length) {
      out += text
      continue
    }
    closeFrom(same)
    const leading = text.match(/^\s*/)?.[0] ?? ''
    out += leading
    for (const mark of wanted.slice(same)) out += OPEN[mark]
    out += text.slice(leading.length)
    open = [...wanted]
  }
  closeFrom(0)

  return out
    .split('\n')
    .map((line) => protectLineStart(line.trimStart()))
    .join('\n')
}

// Caracteres que o Markdown entenderia como formatação ganham uma barra
// invertida na frente: "* * *" digitado no texto continua sendo "* * *".
function escapeInline(text: string): string {
  return text.replace(/[\\`*_[\]<>~]/g, '\\$&')
}

function escapeHeading(text: string): string {
  return escapeInline(text).replace(/#/g, '\\#')
}

// No começo de uma linha, "#", "-", "+", "=" e "1." viram título, lista ou linha:
// também ganham a barra invertida.
function protectLineStart(line: string): string {
  return line.replace(/^([#+=-])/, '\\$1').replace(/^(\d+)([.)])(\s|$)/, '$1\\$2$3')
}

/**
 * Lê o livro aberto e devolve um Markdown por idioma do livro. Um texto que não
 * pode ser lido vira um aviso no lugar dele: o resto do livro sai normalmente.
 */
export function exportBookMarkdown(db: DatabaseSync, book: BookWithAuthor): { language: Language; markdown: string }[] {
  return booksForExport(db, book).map((forExport) => ({
    language: forExport.language,
    markdown: bookToMarkdown(forExport)
  }))
}

/**
 * O livro aberto pronto para virar cópia (Markdown, .txt ou PDF), um por idioma do livro.
 * Um texto que não pode ser lido vira "unreadable": o resto do livro sai normalmente.
 */
export function booksForExport(db: DatabaseSync, book: BookWithAuthor): BookForExport[] {
  const illustrations = listIllustrationRows(db)
  return book.languages.map((language) => ({
    title: book.title,
    author: book.author,
    language,
    nodes: getStructure(db, language),
    textOf: (sceneId) => {
      try {
        return getSceneText(db, sceneId, language).doc
      } catch {
        return 'unreadable'
      }
    },
    // A legenda só aparece no jeito "Com legenda", como no livro.
    illustrations: illustrations.map((illustration) => ({
      id: illustration.id,
      display: illustration.display,
      name: illustration.name,
      afterId: illustration.afterId,
      position: illustration.position,
      createdAt: illustration.createdAt,
      caption: illustration.display === 'caption' ? (illustration.captions[language] ?? '') : ''
    }))
  }))
}

/**
 * O Brainstorm do livro em Markdown, para o backup. null quando ainda está vazio: aí
 * não vira arquivo. Se o texto não puder ser lido, o arquivo sai com o aviso.
 */
export function exportBrainstormMarkdown(db: DatabaseSync, book: Book): string | null {
  const title = `# ${escapeHeading(book.title)} — Brainstorm`
  let doc: RichTextDoc | null
  try {
    doc = getBrainstorm(db).doc
  } catch {
    return `${title}\n\n${UNREADABLE}\n`
  }
  const blocks = doc ? docToBlocks(doc) : []
  if (blocks.length === 0) return null
  return [title, ...blocks].join('\n\n') + '\n'
}

// ---------------------------------------------------------------------------
// Personagens
// ---------------------------------------------------------------------------

/**
 * Os personagens do livro em Markdown, na ordem da lista (principais primeiro, por
 * nome); null se o livro não tem nenhum. Informações em branco ficam de fora.
 */
export function exportCharactersMarkdown(db: DatabaseSync, book: Book): string | null {
  const characters = listCharacterRows(db).sort(compareCharacters)
  if (characters.length === 0) return null
  const names = new Map(characters.map((character) => [character.id, characterName(character)]))
  const blocks = [`# ${escapeHeading(book.title)} — Personagens`]
  for (const character of characters) {
    blocks.push(`## ${escapeHeading(characterName(character))}`)
    const about = [character.role, character.main ? 'principal' : 'secundário'].filter((part) => part !== '')
    blocks.push(`*${escapeInline(about.join(' · '))}*`)
    if (character.summary) blocks.push(protectLineStart(escapeInline(character.summary)))
    if (character.aliases.length > 0) {
      blocks.push(`*Também chamado de: ${escapeInline(character.aliases.join(', '))}*`)
    }
    const fields = character.fields.filter((field) => field.value !== '')
    if (fields.length > 0) {
      blocks.push(
        fields.map((field) => `- **${escapeInline(field.label || 'Informação')}:** ${escapeInline(field.value)}`).join('\n')
      )
    }
    // "Relações: Kael (irmão) · Mira"
    const relations = character.relations.map((relation) => {
      const name = escapeInline(names.get(relation.otherId) ?? 'Sem nome')
      return relation.label ? `${name} (${escapeInline(relation.label)})` : name
    })
    if (relations.length > 0) blocks.push(`**Relações:** ${relations.join(' · ')}`)
    blocks.push(...plainTextToBlocks(character.notes))
  }
  return blocks.join('\n\n') + '\n'
}

// ---------------------------------------------------------------------------
// Notas
// ---------------------------------------------------------------------------

/**
 * As notas do livro em Markdown, as mais novas primeiro, cada uma com o dia em que foi
 * criada ("## 1 de dezembro de 2026") e, depois do texto, as ligações ("Ligada a:
 * Capítulo 2 · Luna · Fundação de Arken · Arken"); null se não há nenhuma (as vazias
 * não contam).
 */
export function exportNotesMarkdown(db: DatabaseSync, book: Book): string | null {
  const notes = listNoteRows(db).filter((note) => note.body.trim() !== '')
  if (notes.length === 0) return null
  const day = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
  // O número de cada capítulo e o nome de cada personagem, evento e lugar.
  const chapters = chapterNumbersOf(db, book)
  const names = new Map<string, string>([
    ...listCharacterRows(db).map((character): [string, string] => [character.id, characterName(character)]),
    ...listEventRows(db).map((event): [string, string] => [event.id, eventTitle(event)]),
    ...listPlaceRows(db).map((place): [string, string] => [place.id, placeName(place)])
  ])
  const blocks = [`# ${escapeHeading(book.title)} — Notas`]
  for (const note of notes) {
    blocks.push(`## ${day.format(new Date(note.createdAt))}`)
    blocks.push(...plainTextToBlocks(note.body))
    const linked = [
      ...note.chapterIds.flatMap((id) => {
        const number = chapters.get(id)
        return number === undefined ? [] : [`Capítulo ${number}`]
      }),
      ...[...note.characterIds, ...note.eventIds, ...note.placeIds].flatMap((id) => names.get(id) ?? [])
    ]
    if (linked.length > 0) blocks.push(`*Ligada a: ${escapeInline(linked.join(' · '))}*`)
  }
  return blocks.join('\n\n') + '\n'
}

/** O número de cada capítulo do livro (na estrutura do primeiro idioma). */
function chapterNumbersOf(db: DatabaseSync, book: Book): Map<string, number> {
  const numbers = new Map<string, number>()
  const visit = (nodes: StructureNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'chapter') numbers.set(node.id, node.number)
      visit(node.children)
    }
  }
  const language = book.languages[0]
  if (language) visit(getStructure(db, language))
  return numbers
}

// ---------------------------------------------------------------------------
// Lugares
// ---------------------------------------------------------------------------

/** Os lugares do livro em Markdown, por nome; null se não há nenhum. */
export function exportPlacesMarkdown(db: DatabaseSync, book: Book): string | null {
  const places = listPlaceRows(db).sort(comparePlaces)
  if (places.length === 0) return null
  const blocks = [`# ${escapeHeading(book.title)} — Lugares`]
  for (const place of places) {
    blocks.push(`## ${escapeHeading(placeName(place))}`)
    if (place.kind) blocks.push(`*${escapeInline(place.kind)}*`)
    const fields = place.fields.filter((field) => field.value !== '')
    if (fields.length > 0) {
      blocks.push(
        fields.map((field) => `- **${escapeInline(field.label || 'Informação')}:** ${escapeInline(field.value)}`).join('\n')
      )
    }
    blocks.push(...plainTextToBlocks(place.notes))
  }
  return blocks.join('\n\n') + '\n'
}

// ---------------------------------------------------------------------------
// Linha do tempo
// ---------------------------------------------------------------------------

/** Os eventos do livro em Markdown, na ordem da linha do tempo; null se não há nenhum. */
export function exportTimelineMarkdown(db: DatabaseSync, book: Book): string | null {
  const events = listEventRows(db)
  if (events.length === 0) return null
  const blocks = [`# ${escapeHeading(book.title)} — Linha do tempo`]
  // Para as ligações: o nome de cada personagem e de cada lugar e o número de cada capítulo.
  const names = new Map(listCharacterRows(db).map((character) => [character.id, characterName(character)]))
  const placeNames = new Map(listPlaceRows(db).map((place) => [place.id, placeName(place)]))
  const chapterNumbers = chapterNumbersOf(db, book)
  // O marco "A história começa" fica antes dos eventos do ano dele (ou no fim).
  const start = getStoryStartYear(db)
  const word = getYearWord(db) // "Ano", ou a palavra que ela escolheu (D5)
  let startShown = start === null
  for (const event of events) {
    if (!startShown && start !== null && event.year >= start) {
      blocks.push(`## ${yearText(start, word)} · A história começa`)
      startShown = true
    }
    blocks.push(`## ${yearText(event.year, word)} · ${escapeHeading(eventTitle(event))}`)
    if (event.when) blocks.push(`*${escapeInline(event.when)}*`)
    // "Personagens: Luna, Kael · Lugares: Arken · Capítulo 6"
    const linked: string[] = []
    const people = event.characterIds.map((id) => names.get(id)).filter((name): name is string => Boolean(name))
    if (people.length > 0) linked.push(`Personagens: ${escapeInline(people.join(', '))}`)
    const where = event.placeIds.map((id) => placeNames.get(id)).filter((name): name is string => Boolean(name))
    if (where.length > 0) linked.push(`Lugares: ${escapeInline(where.join(', '))}`)
    for (const id of event.chapterIds) {
      const number = chapterNumbers.get(id)
      if (number !== undefined) linked.push(`Capítulo ${number}`)
    }
    if (linked.length > 0) blocks.push(linked.join(' · '))
    blocks.push(...plainTextToBlocks(event.notes))
  }
  if (!startShown && start !== null) blocks.push(`## ${yearText(start, word)} · A história começa`)
  return blocks.join('\n\n') + '\n'
}

// Texto livre (as notas): um bloco por parágrafo (separados por linha em branco); dentro
// dele, cada quebra de linha vira uma quebra de linha do Markdown.
function plainTextToBlocks(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) =>
      paragraph
        .split('\n')
        .map((line) => protectLineStart(escapeInline(line.trim())))
        .filter((line) => line !== '')
        .join('\\\n')
    )
    .filter((paragraph) => paragraph !== '')
}

// ---------------------------------------------------------------------------
// Contos do Stories Board ("Pegue essa quest")
// ---------------------------------------------------------------------------

/** Um conto para o backup: o nome (vira o nome do arquivo, sem ".md") e o Markdown. */
export interface StoryMarkdown {
  name: string
  content: string
}

/**
 * Os contos das seeds do quadro em Markdown, um por conto com texto (os vazios
 * ficam de fora). O nome é o título do conto; sem ele, o da seed; sem nenhum dos
 * dois, as primeiras palavras da ideia. Lê o banco da biblioteca já aberto.
 *
 *   # O Faroleiro
 *   *Ideia: Um faroleiro recebe cartas endereçadas ao mar.*
 *   O texto, parágrafo por parágrafo.
 */
export function exportSeedStoriesMarkdown(db: DatabaseSync): StoryMarkdown[] {
  const stories: StoryMarkdown[] = []
  for (const seed of listSeedsOnBoard(db)) {
    if (!seed.story || seed.story.wordCount === 0) continue
    const row = getSeedStoryRow(db, seed.id)
    if (!row) continue
    const name = row.title || seed.title || seedName(seed)
    stories.push({ name, content: storyToMarkdown(name, seed.premise, seed.inspiration, row.body) })
  }
  return stories
}

function storyToMarkdown(name: string, premise: string, inspiration: string, body: string | null): string {
  const blocks = [`# ${escapeHeading(name)}`, `*Ideia: ${escapeInline(premise.replace(/\s+/g, ' ').trim())}*`]
  for (const line of inspirationList(inspiration)) blocks.push(`*Inspiração: ${escapeInline(line.replace(/\s+/g, ' '))}*`)
  // Como nos livros: um texto que não pode ser lido vira um aviso, e o resto segue.
  let doc: unknown = null
  if (body !== null) {
    try {
      doc = JSON.parse(body)
    } catch {
      doc = undefined
    }
  }
  if (doc !== null && !isRichTextDoc(doc)) blocks.push(UNREADABLE)
  else if (doc) blocks.push(...docToBlocks(doc))
  return blocks.join('\n\n') + '\n'
}
