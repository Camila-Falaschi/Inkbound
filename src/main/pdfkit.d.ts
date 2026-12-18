// Tipos do pdfkit para o TypeScript. O pacote não traz os seus, então aqui fica só o
// que o Inkbound usa (em services/pdf-export.ts). Se um dia usar mais, é só acrescentar.
declare module 'pdfkit' {
  interface PdfMargins {
    top: number
    bottom: number
    left: number
    right: number
  }

  interface PdfTextOptions {
    /** Largura da caixa do texto (padrão: até a margem direita). */
    width?: number
    align?: 'left' | 'center' | 'right' | 'justify'
    underline?: boolean
    /** Espaço a mais em cada espaço entre as palavras (para justificar a linha). */
    wordSpacing?: number
    /** false = não quebra a linha (e não cria página nova sozinho). */
    lineBreak?: boolean
  }

  interface PdfDocumentOptions {
    /** Tamanho da página em pontos (1/72 de polegada). */
    size?: [number, number]
    margins?: PdfMargins
    /** Guarda as páginas até o fim, para voltar a elas (números de página). */
    bufferPages?: boolean
    /** A fonte inicial (aqui, o arquivo da Literata: assim o pdfkit não carrega a Helvetica). */
    font?: string
    /** O idioma do documento ("pt-BR", "en-US"). */
    lang?: string
    info?: { Title?: string; Author?: string; Creator?: string; Producer?: string }
    /** Mostra o título (e não o nome do arquivo) na barra do leitor de PDF. */
    displayTitle?: boolean
  }

  /** Uma imagem aberta pelo pdfkit (JPEG ou PNG), com o tamanho em pixels. */
  interface PdfImage {
    width: number
    height: number
  }

  class PDFDocument {
    constructor(options?: PdfDocumentOptions)
    /** Onde o próximo texto começa. */
    x: number
    y: number
    page: { width: number; height: number; margins: PdfMargins }
    registerFont(name: string, src: string): this
    font(name: string): this
    fontSize(size: number): this
    fillColor(color: string): this
    text(text: string, options?: PdfTextOptions): this
    text(text: string, x: number, y: number, options?: PdfTextOptions): this
    /** A largura do texto na fonte e no tamanho atuais, em pontos. */
    widthOfString(text: string): number
    /** A altura de uma linha na fonte e no tamanho atuais (com o espaço da fonte entre linhas). */
    currentLineHeight(includeGap?: boolean): number
    moveDown(lines?: number): this
    addPage(): this
    openImage(src: Buffer): PdfImage
    image(src: PdfImage, x: number, y: number, options?: { width?: number; height?: number }): this
    save(): this
    restore(): this
    moveTo(x: number, y: number): this
    lineTo(x: number, y: number): this
    closePath(): this
    fill(color?: string): this
    /** A grossura do traço, em pontos. */
    lineWidth(width: number): this
    /** A transparência do traço: 0 = invisível, 1 = cheio. */
    strokeOpacity(opacity: number): this
    /** Desenha o caminho como traço (a linha que separa ideias). */
    stroke(color?: string): this
    bufferedPageRange(): { start: number; count: number }
    switchToPage(index: number): this
    on(event: 'data', listener: (chunk: Buffer) => void): this
    on(event: 'end', listener: () => void): this
    on(event: 'error', listener: (error: Error) => void): this
    end(): void
  }

  export default PDFDocument
}
