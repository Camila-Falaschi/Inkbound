// Links da internet num texto simples (ajuste 29). As telas usam para mostrar o link, e o
// processo principal confere de novo antes de abrir no navegador (ver "links:open" em ipc.ts).

/** Um pedaço do texto. Com "url", é um link. */
export interface TextPiece {
  text: string
  url?: string
}

/**
 * O endereço pronto para o navegador, ou null. Só sites (http e https): nada de arquivos do
 * computador, programas ou comandos, nem endereço com usuário e senha escondidos.
 */
export function webAddress(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  try {
    const url = new URL(/^www\./i.test(raw) ? `https://${raw}` : raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (url.username !== '' || url.password !== '') return null
    return url.href
  } catch {
    return null
  }
}

/** Separa os links do resto: "Full Bloom - https://youtu.be/x" vira o texto e o link. */
export function splitLinks(text: string): TextPiece[] {
  const pieces: TextPiece[] = []
  let end = 0
  for (const match of text.matchAll(/(?:https?:\/\/|\bwww\.)\S+/gi)) {
    const link = withoutTrailingPunctuation(match[0])
    const url = webAddress(link)
    if (!url) continue
    if (match.index > end) pieces.push({ text: text.slice(end, match.index) })
    pieces.push({ text: link, url })
    end = match.index + link.length
  }
  if (end < text.length) pieces.push({ text: text.slice(end) })
  return pieces
}

// "(ver https://youtu.be/x)." → o ")" e o "." são da frase. Um ")" que fecha um "(" do
// próprio endereço fica: "https://pt.wikipedia.org/wiki/Arken_(cidade)".
function withoutTrailingPunctuation(link: string): string {
  let result = link
  for (;;) {
    const last = result.at(-1) ?? ''
    const closesOwn = last === ')' && result.split('(').length >= result.split(')').length
    if (closesOwn || !/[.,;:!?'"”’»)\]}>]/.test(last)) return result
    result = result.slice(0, -1)
  }
}
