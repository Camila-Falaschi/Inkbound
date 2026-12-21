import type { DatabaseSync } from 'node:sqlite'
import PDFDocument from 'pdfkit'
import type { Language } from '../../shared/book'
import { SEPARATOR_LINE, type RichTextDoc, type RichTextNode } from '../../shared/rich-text'
import { getCoverImage } from '../repositories/cover-image-repo'
import { getIllustrationImage } from '../repositories/illustration-repo'
import {
  bookBlocks,
  booksForExport,
  ILLUSTRATION_WORD,
  type BookForExport,
  type BookWithAuthor,
  type IllustrationForExport
} from './markdown-export'

// O PDF de um livro, num idioma: montado como um livro, para ler (ou imprimir) sem o
// Inkbound. Feito aqui mesmo, sem internet, pelo pdfkit (aberto, MIT), com a fonte
// Literata embutida (src/main/fonts, licença OFL).
//
//   antes de tudo: a imagem da capa, se ela subiu uma (a página inteira, sem número)
//   página 1: o título e o autor (folha de rosto)
//   cada parte: uma página só dela ("Parte I" e o título)
//   cada capítulo: começa numa página nova ("Capítulo 1", o título e um losango dourado)
//   o texto: justificado, com recuo na primeira linha (menos logo depois de um título);
//            negrito, itálico e sublinhado como no editor
//   as ilustrações: a imagem no lugar dela, com a legenda quando é "Com legenda"
//                   (as do começo do livro ficam na página seguinte à folha de rosto)
//   o número da página embaixo (menos na folha de rosto)
//
//   no fim: a imagem da contracapa, se ela subiu uma (a página inteira, sem número)
//
// A ordem do livro vem de bookBlocks (markdown-export.ts), a mesma do Markdown e do .txt.

/** Os arquivos da fonte embutida no PDF (no app, vêm de src/main/pdf-fonts.ts). */
export interface PdfFonts {
  regular: string
  italic: string
  bold: string
  boldItalic: string
}

/** A imagem inteira de uma ilustração, como está guardada no livro (ou null). */
export type ImageLookup = (illustrationId: string) => { data: Uint8Array; type: string } | null

/** A imagem da capa e a da contracapa (ajuste 24), as que ela subiu. */
export interface PdfCovers {
  front?: { data: Uint8Array; type: string } | null
  back?: { data: Uint8Array; type: string } | null
}

// Página A5 (148 × 210 mm), em pontos (1 ponto = 1/72 de polegada).
const PAGE_SIZE: [number, number] = [419.53, 595.28]
const MARGINS = { top: 62, bottom: 66, left: 56, right: 56 }

// As cores do design: a tinta azul-marinho e o dourado dos rótulos e ornamentos.
const INK = '#1E2A4A'
const LABEL_GOLD = '#8E6420'
const ORNAMENT_GOLD = '#B08A3E'

const BODY_SIZE = 10.5
const LINE_GAP = 3.5
const FIRST_LINE_INDENT = 15

const UNREADABLE: Record<Language, string> = {
  'pt-BR': '[Este texto não pôde ser lido.]',
  'en-US': '[This text could not be read.]',
  'it-IT': '[Non è stato possibile leggere questo testo.]'
}

/** Os PDFs do livro aberto, um por idioma do livro. */
export async function exportBookPdfs(
  db: DatabaseSync,
  book: BookWithAuthor,
  fonts: PdfFonts
): Promise<{ language: Language; pdf: Uint8Array }[]> {
  const imageOf: ImageLookup = (id) => getIllustrationImage(db, id)
  const covers: PdfCovers = { front: getCoverImage(db, 'front'), back: getCoverImage(db, 'back') }
  const pdfs: { language: Language; pdf: Uint8Array }[] = []
  for (const forExport of booksForExport(db, book)) {
    pdfs.push({ language: forExport.language, pdf: await bookToPdf(forExport, fonts, imageOf, covers) })
  }
  return pdfs
}

/**
 * O livro, num idioma, em PDF. Assíncrono porque o pdfkit entrega o arquivo aos
 * pedaços (e pode precisar comprimir imagens PNG antes de terminar).
 */
export function bookToPdf(
  book: BookForExport,
  fonts: PdfFonts,
  imageOf: ImageLookup,
  covers: PdfCovers = {}
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: PAGE_SIZE,
      margins: MARGINS,
      bufferPages: true, // para pôr os números de página no fim
      font: fonts.regular,
      lang: book.language,
      info: { Title: book.title, Author: book.author, Creator: 'Inkbound', Producer: 'Inkbound' },
      displayTitle: true
    })
    const chunks: Buffer[] = []
    doc.on('data', (chunk) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    try {
      doc.registerFont('regular', fonts.regular)
      doc.registerFont('italic', fonts.italic)
      doc.registerFont('bold', fonts.bold)
      doc.registerFont('boldItalic', fonts.boldItalic)
      new BookWriter(doc, book, imageOf, covers).write()
      doc.end()
    } catch (error) {
      reject(error)
    }
  })
}

/** Um trecho do parágrafo com a mesma formatação. */
interface Run {
  text: string
  bold: boolean
  italic: boolean
  underline: boolean
}

/** Um pedaço de palavra com uma formatação só ("petricor" em itálico e a vírgula depois). */
interface Piece {
  text: string
  font: string
  underline: boolean
  width: number
}

/** Uma palavra: os pedaços colados, sem espaço, e o espaço que vem depois dela (se vem). */
interface Word {
  pieces: Piece[]
  width: number
  space: { font: string; underline: boolean; width: number } | null
}

/** Uma linha do parágrafo, pronta para desenhar. */
interface Line {
  words: Word[]
  indent: number
  justify: boolean
}

/** Um desenho só: palavras seguidas com a mesma formatação, a partir de x. */
interface Segment {
  text: string
  font: string
  underline: boolean
  x: number
  width: number
  /** Quantos espaços entre palavras o trecho tem. */
  gaps: number
}

/** Escreve o livro no documento, página por página. */
class BookWriter {
  /** O próximo parágrafo é o primeiro depois de um título (sem recuo, como nos livros). */
  private afterHeading = true
  /** Ainda na folha de rosto: o que vier depois dela começa numa página nova. */
  private onTitlePage = true
  /** Logo depois do título do capítulo: a primeira cena não precisa de espaço a mais. */
  private justOpenedChapter = false

  /** Quantas páginas vêm antes da folha de rosto (a da capa) e depois do livro (a da contracapa). */
  private pagesBefore = 0
  private pagesAfter = 0

  constructor(
    private readonly doc: PDFDocument,
    private readonly book: BookForExport,
    private readonly imageOf: ImageLookup,
    private readonly covers: PdfCovers
  ) {}

  write(): void {
    const front = this.coverImage(this.covers.front)
    if (front) {
      this.fullPageImage(front)
      this.pagesBefore = 1
      this.doc.addPage()
    }
    this.titlePage()
    for (const block of bookBlocks(this.book)) {
      switch (block.kind) {
        case 'heading':
          if (block.itemKind === 'part') this.partPage(block.label, block.title)
          else if (block.itemKind === 'chapter') this.chapterHeading(block.label, block.title)
          else this.sceneHeading(block.label, block.title)
          break
        case 'text':
          this.text(block.doc)
          break
        case 'unreadable':
          this.paragraph([{ text: UNREADABLE[this.book.language], bold: false, italic: true, underline: false }])
          break
        case 'illustration':
          this.illustration(block.illustration)
          break
      }
    }
    const back = this.coverImage(this.covers.back)
    if (back) {
      this.doc.addPage()
      this.fullPageImage(back)
      this.pagesAfter = 1
    }
    this.pageNumbers()
  }

  /** A imagem da capa ou da contracapa aberta, ou null (sem imagem, ou uma que não abre: fica de fora). */
  private coverImage(stored: { data: Uint8Array; type: string } | null | undefined): ReturnType<PDFDocument['openImage']> | null {
    if (!stored) return null
    try {
      return this.doc.openImage(Buffer.from(stored.data))
    } catch {
      return null
    }
  }

  /**
   * A imagem da capa ou da contracapa ocupando a página inteira: ela preenche a página e
   * as sobras são cortadas (a página é um pouco mais estreita que 2:3), centralizada.
   */
  private fullPageImage(image: ReturnType<PDFDocument['openImage']>): void {
    const { width: pageWidth, height: pageHeight } = this.doc.page
    const scale = Math.max(pageWidth / image.width, pageHeight / image.height)
    const width = image.width * scale
    const height = image.height * scale
    this.doc.image(image, (pageWidth - width) / 2, (pageHeight - height) / 2, { width, height })
  }

  // --- Medidas da página -----------------------------------------------------------

  private get contentWidth(): number {
    return this.doc.page.width - MARGINS.left - MARGINS.right
  }

  private get contentBottom(): number {
    return this.doc.page.height - MARGINS.bottom
  }

  /** Começa uma página nova se faltar espaço para "height" pontos. */
  private ensureSpace(height: number): void {
    if (this.doc.y + height > this.contentBottom) this.doc.addPage()
  }

  /** Um texto centralizado na largura do texto. */
  private centered(text: string, font: string, size: number, color: string): void {
    this.doc.font(font).fontSize(size).fillColor(color)
    this.doc.text(text, MARGINS.left, this.doc.y, { width: this.contentWidth, align: 'center' })
  }

  /** O losango dourado (o ornamento do design embaixo dos títulos), centralizado. */
  private diamond(): void {
    const centerX = this.doc.page.width / 2
    const centerY = this.doc.y + 8
    const radius = 3.2
    this.doc
      .save()
      .moveTo(centerX, centerY - radius)
      .lineTo(centerX + radius, centerY)
      .lineTo(centerX, centerY + radius)
      .lineTo(centerX - radius, centerY)
      .closePath()
      .fill(ORNAMENT_GOLD)
      .restore()
    this.doc.y = centerY + radius + 6
  }

  // --- Títulos ---------------------------------------------------------------------

  private titlePage(): void {
    this.doc.y = this.doc.page.height * 0.3
    this.centered(this.book.title, 'bold', 24, INK)
    this.doc.moveDown(0.6)
    this.diamond()
    if (this.book.author.trim()) {
      this.doc.moveDown(0.6)
      this.centered(this.book.author.trim(), 'italic', 13, INK)
    }
  }

  /** Uma parte ocupa uma página só dela, com o nome no meio. */
  private partPage(label: string, title: string): void {
    this.newPage()
    this.doc.y = this.doc.page.height * 0.36
    this.centered(label, 'regular', 12, LABEL_GOLD)
    if (title) {
      this.doc.moveDown(0.4)
      this.centered(title, 'bold', 20, INK)
    }
    this.doc.moveDown(0.4)
    this.diamond()
    this.afterHeading = true
  }

  /** Cada capítulo começa numa página nova, um pouco abaixo do topo. */
  private chapterHeading(label: string, title: string): void {
    this.newPage()
    this.doc.y = MARGINS.top + 60
    this.centered(label, 'regular', 11, LABEL_GOLD)
    if (title) {
      this.doc.moveDown(0.3)
      this.centered(title, 'bold', 17, INK)
    }
    this.doc.moveDown(0.3)
    this.diamond()
    this.doc.moveDown(2)
    this.afterHeading = true
    this.justOpenedChapter = true
  }

  /** O título de uma cena (só em capítulo com mais de uma), sem página nova. */
  private sceneHeading(label: string, title: string): void {
    if (!this.atTopOfPage() && !this.justOpenedChapter) this.doc.moveDown(1.5)
    this.justOpenedChapter = false
    this.ensureSpace(70) // o título não fica sozinho no pé da página
    this.centered(title ? `${label} · ${title}` : label, 'italic', 10.5, LABEL_GOLD)
    this.doc.moveDown(1)
    this.afterHeading = true
  }

  private newPage(): void {
    this.doc.addPage()
    this.onTitlePage = false
  }

  private atTopOfPage(): boolean {
    return this.doc.y <= MARGINS.top + 1
  }

  // --- Texto -----------------------------------------------------------------------

  private text(doc: RichTextDoc): void {
    for (const paragraph of doc.content ?? []) {
      if (paragraph.type === SEPARATOR_LINE) {
        this.separatorLine()
        continue
      }
      const runs = runsOf(paragraph.content ?? [])
      if (runs.every((run) => run.text.trim() === '')) continue // parágrafo vazio
      this.paragraph(runs)
    }
  }

  /**
   * Um parágrafo justificado. As linhas são quebradas aqui, e não pelo pdfkit: com
   * trechos de fontes diferentes na mesma linha (uma palavra em itálico no meio), o
   * pdfkit perde o espaço entre os trechos e justifica cada trecho separado.
   */
  private paragraph(runs: Run[]): void {
    const indent = this.afterHeading ? 0 : FIRST_LINE_INDENT
    this.afterHeading = false
    this.justOpenedChapter = false
    const textHeight = this.doc.font('regular').fontSize(BODY_SIZE).currentLineHeight(true)
    let y = this.doc.y
    for (const line of this.breakLines(this.wordsOf(runs), indent)) {
      if (y + textHeight > this.contentBottom) {
        this.newPage()
        y = this.doc.y
      }
      this.drawLine(line, y)
      y += textHeight + LINE_GAP
    }
    this.doc.x = MARGINS.left
    this.doc.y = y
  }

  /**
   * A linha que separa ideias (os cinco hífens): fina, na largura do texto, no meio do
   * espaço de uma linha. O parágrafo depois dela começa sem recuo, como depois de um título.
   */
  private separatorLine(): void {
    const height = this.doc.font('regular').fontSize(BODY_SIZE).currentLineHeight(true) + LINE_GAP
    this.ensureSpace(height)
    const y = this.doc.y + height / 2
    this.doc
      .save()
      .moveTo(MARGINS.left, y)
      .lineTo(MARGINS.left + this.contentWidth, y)
      .lineWidth(0.6)
      .strokeOpacity(0.45)
      .stroke(INK)
      .restore()
    this.doc.x = MARGINS.left
    this.doc.y += height
    this.afterHeading = true
    this.justOpenedChapter = false
  }

  /** A largura de um texto numa das fontes, no tamanho do texto. */
  private measure(text: string, font: string): number {
    return this.doc.font(font).fontSize(BODY_SIZE).widthOfString(text)
  }

  /**
   * As palavras do parágrafo, com as quebras de linha (Shift+Enter) no meio. Vários
   * espaços seguidos contam como um (como na tela); o espaço sem quebra (Ctrl+Shift+
   * Espaço) não separa palavras.
   */
  private wordsOf(runs: Run[]): (Word | 'break')[] {
    const items: (Word | 'break')[] = []
    let current: Word | null = null
    for (const run of runs) {
      const font = fontFor(run)
      for (const token of run.text.split(/(\n|[ \t]+)/)) {
        if (token === '') continue
        if (token === '\n') {
          if (current) items.push(current)
          current = null
          items.push('break')
        } else if (/^[ \t]+$/.test(token)) {
          if (current) {
            current.space = { font, underline: run.underline, width: this.measure(' ', font) }
            items.push(current)
          }
          current = null
        } else {
          current ??= { pieces: [], width: 0, space: null }
          const width = this.measure(token, font)
          current.pieces.push({ text: token, font, underline: run.underline, width })
          current.width += width
        }
      }
    }
    if (current) items.push(current)
    return items
  }

  /**
   * Distribui as palavras em linhas: cada linha leva as palavras que cabem. A última
   * linha do parágrafo e a linha antes de uma quebra (Shift+Enter) não são justificadas.
   */
  private breakLines(items: (Word | 'break')[], indent: number): Line[] {
    const lines: Line[] = []
    let words: Word[] = []
    let width = 0
    const available = () => this.contentWidth - (lines.length === 0 ? indent : 0)
    const endLine = (justify: boolean) => {
      lines.push({ words, indent: lines.length === 0 ? indent : 0, justify })
      words = []
      width = 0
    }

    for (const item of items) {
      if (item === 'break') {
        endLine(false)
        continue
      }
      let word = item
      const last = words.at(-1)
      if (last) {
        const gap = last.space?.width ?? 0
        if (width + gap + word.width <= available()) {
          words.push(word)
          width += gap + word.width
          continue
        }
        endLine(true)
      }
      // Uma palavra maior que a linha inteira (um endereço comprido) é cortada.
      while (word.width > available()) {
        const [head, tail] = this.splitWord(word, available())
        words = [head]
        endLine(false)
        word = tail
      }
      words = [word]
      width = word.width
    }
    if (words.length > 0) endLine(false)
    return lines
  }

  /** Corta uma palavra comprida demais: o começo que cabe na largura e o resto. */
  private splitWord(word: Word, available: number): [Word, Word] {
    const head: Piece[] = []
    let width = 0
    for (const [index, piece] of word.pieces.entries()) {
      if (width + piece.width <= available) {
        head.push(piece)
        width += piece.width
        continue
      }
      const letters = Array.from(piece.text)
      let count = 0
      while (count < letters.length && width + this.measure(letters.slice(0, count + 1).join(''), piece.font) <= available) {
        count++
      }
      if (count === 0 && head.length === 0) count = 1 // pelo menos uma letra por linha
      const fits = letters.slice(0, count).join('')
      const rest = letters.slice(count).join('')
      if (fits) head.push({ ...piece, text: fits, width: this.measure(fits, piece.font) })
      const tail = [...(rest ? [{ ...piece, text: rest, width: this.measure(rest, piece.font) }] : []), ...word.pieces.slice(index + 1)]
      return [wordOf(head, null), wordOf(tail, word.space)]
    }
    return [word, wordOf([], word.space)] // não acontece: a palavra inteira cabia
  }

  /**
   * Desenha uma linha. Trechos seguidos com a mesma formatação vão num desenho só,
   * com os espaços; para justificar, cada espaço entre as palavras ganha o mesmo tanto
   * a mais ("wordSpacing").
   */
  private drawLine(line: Line, y: number): void {
    const { words } = line
    const natural = words.reduce(
      (sum, word, index) => sum + word.width + (index < words.length - 1 ? (word.space?.width ?? 0) : 0),
      0
    )
    const extra =
      line.justify && words.length > 1 ? Math.max(0, (this.contentWidth - line.indent - natural) / (words.length - 1)) : 0

    let segment: Segment | null = null
    let x = MARGINS.left + line.indent
    const draw = (done: Segment) => {
      this.doc.font(done.font).fontSize(BODY_SIZE).fillColor(INK)
      this.doc.text(done.text, done.x, y, {
        lineBreak: false,
        underline: done.underline,
        ...(extra > 0 && done.gaps > 0 ? { wordSpacing: extra } : {})
      })
      x = done.x + done.width + done.gaps * extra
    }

    for (const [wordIndex, word] of words.entries()) {
      const space = wordIndex > 0 ? words[wordIndex - 1]?.space : null
      for (const [pieceIndex, piece] of word.pieces.entries()) {
        const sameLook = segment && segment.font === piece.font && segment.underline === piece.underline
        if (segment && sameLook && pieceIndex > 0) {
          // A continuação da mesma palavra, com a mesma formatação.
          segment.text += piece.text
          segment.width += piece.width
        } else if (segment && sameLook && space && space.font === piece.font && space.underline === piece.underline) {
          // A próxima palavra, separada por um espaço com a mesma formatação.
          segment.text += ` ${piece.text}`
          segment.width += space.width + piece.width
          segment.gaps++
        } else {
          if (segment) draw(segment)
          if (pieceIndex === 0 && space) x += space.width + extra
          segment = { text: piece.text, font: piece.font, underline: piece.underline, x, width: piece.width, gaps: 0 }
        }
      }
    }
    if (segment) draw(segment)
  }

  // --- Ilustrações -----------------------------------------------------------------

  /**
   * A imagem no lugar dela: na largura do texto ("Largura toda") ou menor e centralizada,
   * sem passar de 60% da altura da página; com a legenda embaixo quando há.
   * Se a imagem não abre (arquivo estragado), fica escrito o lugar dela, como no .txt:
   * o resto do livro não se perde por causa de uma imagem.
   */
  private illustration(illustration: IllustrationForExport): void {
    if (this.onTitlePage) this.newPage() // ilustração do começo do livro
    const stored = illustration.id ? this.imageOf(illustration.id) : null
    let image: ReturnType<PDFDocument['openImage']>
    try {
      if (!stored) throw new Error('ilustração sem imagem')
      image = this.doc.openImage(Buffer.from(stored.data))
    } catch {
      const name = illustration.name.trim()
      const word = ILLUSTRATION_WORD[this.book.language]
      this.paragraph([{ text: name ? `[${word}: ${name}]` : `[${word}]`, bold: false, italic: true, underline: false }])
      this.afterHeading = true
      return
    }

    const maxWidth = this.contentWidth * (illustration.display === 'full' ? 1 : 0.65)
    const maxHeight = (this.contentBottom - MARGINS.top) * 0.6
    const scale = Math.min(maxWidth / image.width, maxHeight / image.height)
    const width = image.width * scale
    const height = image.height * scale
    const caption = illustration.caption.replace(/\s+/g, ' ').trim()
    const captionHeight = caption ? 30 : 0

    if (!this.atTopOfPage()) this.doc.moveDown(1)
    this.ensureSpace(height + captionHeight)
    this.doc.image(image, MARGINS.left + (this.contentWidth - width) / 2, this.doc.y, { width, height })
    this.doc.y += height + 8
    if (caption) this.centered(caption, 'italic', 9, INK)
    this.doc.moveDown(1)
    this.afterHeading = true
    this.justOpenedChapter = false
  }

  // --- Números de página -------------------------------------------------------------

  /** O número embaixo de cada página, menos da folha de rosto. */
  /**
   * O número embaixo de cada página, contando da folha de rosto (que é a 1 e não mostra o
   * número). As páginas da capa e da contracapa ficam sem número e não contam.
   */
  private pageNumbers(): void {
    const { start, count } = this.doc.bufferedPageRange()
    const titleIndex = start + this.pagesBefore
    for (let index = titleIndex + 1; index < start + count - this.pagesAfter; index++) {
      this.doc.switchToPage(index)
      // Escrever no rodapé, abaixo da margem: sem a margem de baixo por um instante,
      // senão o pdfkit acha que a página acabou e cria outra.
      const margins = this.doc.page.margins
      this.doc.page.margins = { ...margins, bottom: 0 }
      this.doc.font('regular').fontSize(8.5).fillColor(LABEL_GOLD)
      this.doc.text(String(index - titleIndex + 1), 0, this.doc.page.height - MARGINS.bottom / 2 - 6, {
        width: this.doc.page.width,
        align: 'center',
        lineBreak: false
      })
      this.doc.page.margins = margins
    }
  }
}

/** Os trechos de um parágrafo do editor. Shift+Enter vira uma quebra de linha no trecho. */
function runsOf(inline: RichTextNode[]): Run[] {
  const runs: Run[] = []
  for (const node of inline) {
    if (node.type === 'hardBreak') {
      const last = runs.at(-1)
      if (last) last.text += '\n'
      continue
    }
    const text = node.text ?? ''
    if (text === '') continue
    const has = (mark: string) => node.marks?.some((m) => m.type === mark) ?? false
    runs.push({ text, bold: has('bold'), italic: has('italic'), underline: has('underline') })
  }
  return runs
}

function wordOf(pieces: Piece[], space: Word['space']): Word {
  return { pieces, width: pieces.reduce((sum, piece) => sum + piece.width, 0), space }
}

function fontFor(run: Run): string {
  if (run.bold) return run.italic ? 'boldItalic' : 'bold'
  return run.italic ? 'italic' : 'regular'
}
