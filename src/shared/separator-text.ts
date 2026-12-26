// A linha que separa ideias nos textos simples (ajuste 36): a nota de um livro, a ideia de
// uma quest, um fragmento. Eles não têm formatação, então a linha é uma fileira de traços
// sozinha numa linha do texto. Nas telas de leitura ela vira um fio (SeparatedText); onde
// o texto aparece resumido, ela some (withoutSeparators).
// Nos editores a linha é outra: um bloco de verdade (SEPARATOR_LINE, em rich-text.ts).

/** A fileira que os cinco hífens viram. */
export const SEPARATOR_TEXT = '─'.repeat(20)

/** Se uma linha do texto é a fileira (ela pode ter apagado ou somado alguns traços). */
export function isSeparatorText(line: string): boolean {
  return /^─{5,}$/.test(line.trim())
}

/**
 * O texto em pedaços, na ordem: null onde há uma fileira; os trechos entre elas vêm sem
 * as linhas em branco encostadas nela (o fio já tem o respiro dele).
 */
export function separatedParts(text: string): (string | null)[] {
  const groups: string[][] = [[]]
  for (const line of text.split('\n')) {
    if (isSeparatorText(line)) groups.push([])
    else groups.at(-1)!.push(line)
  }
  const last = groups.length - 1
  return groups.flatMap((lines, index) => {
    let part = lines.join('\n')
    if (index > 0) part = part.replace(/^(?:[ \t\r]*\n)+/, '')
    if (index < last) part = part.replace(/(?:\n[ \t\r]*)+$/, '')
    const kept = part.trim() === '' && last > 0 ? [] : [part]
    return index === 0 ? kept : [null, ...kept]
  })
}

/** O texto sem as fileiras, para os lugares que mostram só um resumo. */
export function withoutSeparators(text: string): string {
  return text
    .split('\n')
    .filter((line) => !isSeparatorText(line))
    .join('\n')
}
