// Texto do editor, usado pelos dois lados: as telas editam (TipTap) e o
// processo principal grava no banco (item_text.body) e conta as palavras.
//
// O formato é o JSON do TipTap (que é o do ProseMirror, a base dele):
//   { type: 'doc', content: [
//     { type: 'paragraph', content: [
//       { type: 'text', text: 'Era uma vez ' },
//       { type: 'text', text: 'Luna', marks: [{ type: 'bold' }] } ] } ] }
// Ele guarda tudo sem perda e tem lugar para as marcas que vierem depois
// (comentários, "usado no Cap. N"...). A cópia em Markdown sai dele.

/** Um pedaço do documento: o documento, um parágrafo, um trecho de texto, uma quebra de linha... */
export interface RichTextNode {
  type: string
  /** Só nos trechos de texto. */
  text?: string
  /** Os pedaços de dentro (o documento tem parágrafos; o parágrafo tem trechos). */
  content?: RichTextNode[]
  /** Formatação de um trecho: negrito, itálico, sublinhado. */
  marks?: { type: string; attrs?: Record<string, unknown> }[]
  attrs?: Record<string, unknown>
}

/** O documento inteiro: é isto que fica gravado no banco. */
export interface RichTextDoc extends RichTextNode {
  type: 'doc'
}

/**
 * A linha que separa ideias (cinco hífens sozinhos num parágrafo, item 21): um bloco
 * entre os parágrafos, sem texto. Não conta como parágrafo no "parágrafo N" dos
 * comentários, das referências e da busca (como nos números do Lado a lado).
 */
export const SEPARATOR_LINE = 'horizontalRule'

/**
 * O título de um tema do Brainstorm (ajuste 39): um bloco com texto, como o parágrafo. Só
 * existe no Brainstorm; ver features/brainstorm/topics.ts.
 */
export const TOPIC = 'topic'

/**
 * O número de cada bloco do texto como parágrafo (1 = o primeiro), na ordem dos
 * blocos; a linha que separa ideias fica com o número do parágrafo de antes dela
 * (ela mesma não tem texto, então nada aponta para ela).
 */
export function paragraphNumbers(doc: RichTextNode | null): number[] {
  let number = 0
  return (doc?.content ?? []).map((block) => (block.type === SEPARATOR_LINE ? number : ++number))
}

/**
 * Quantas palavras tem um texto. Palavra = pedaço entre espaços com pelo menos
 * uma letra ou um número, como no Word: "guarda-chuva" e "d'água" contam 1;
 * "—" ou "* * *" sozinhos não contam.
 */
export function countWords(text: string): number {
  return text.split(/\s+/).filter((piece) => /[\p{L}\p{N}]/u.test(piece)).length
}

/** Palavras de um documento do editor. */
export function docWordCount(doc: RichTextNode): number {
  return countWords(plainText(doc))
}

/** O texto puro de um documento, sem formatação: um parágrafo por linha. */
export function docPlainText(doc: RichTextNode): string {
  return plainText(doc).trim()
}

/**
 * O texto de cada parágrafo, sem formatação (Shift+Enter vira quebra de linha).
 * Parágrafos vazios ficam de fora. Usado para comparar versões.
 */
export function docParagraphs(doc: RichTextNode): string[] {
  return (doc.content ?? []).map((paragraph) => plainText(paragraph).trim()).filter((text) => text !== '')
}

// O texto puro, com uma quebra de linha depois de cada parágrafo (e em cada
// Shift+Enter), para a última palavra de um parágrafo não grudar na primeira do outro.
function plainText(node: RichTextNode): string {
  if (typeof node.text === 'string') return node.text
  if (node.type === 'hardBreak') return '\n'
  return (node.content ?? []).map(plainText).join('') + '\n'
}

// Limite de profundidade na validação. O documento real tem 3 níveis
// (documento → parágrafo → texto); o limite só impede um pedido absurdo de travar a conferência.
const MAX_DEPTH = 32

/**
 * Confere se um valor tem o formato de documento do editor. Usado no processo
 * principal antes de gravar: o texto chega da tela pelo IPC como "unknown".
 */
export function isRichTextDoc(value: unknown): value is RichTextDoc {
  return isNode(value, 0) && (value as RichTextNode).type === 'doc'
}

function isNode(value: unknown, depth: number): boolean {
  if (depth > MAX_DEPTH || !isObject(value)) return false
  const { type, text, content, marks, attrs } = value
  if (typeof type !== 'string' || type === '') return false
  if (text !== undefined && typeof text !== 'string') return false
  if (attrs !== undefined && !isObject(attrs)) return false
  if (content !== undefined && !(Array.isArray(content) && content.every((child) => isNode(child, depth + 1)))) {
    return false
  }
  if (marks !== undefined) {
    const validMarks =
      Array.isArray(marks) &&
      marks.every((mark) => isObject(mark) && typeof mark.type === 'string' && (mark.attrs === undefined || isObject(mark.attrs)))
    if (!validMarks) return false
  }
  return true
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
