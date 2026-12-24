import type { GrammarIssue } from '../../../../shared/grammar'

// Os erros num campo de texto simples (a ideia de uma quest, um fragmento). Só contas,
// sem tela: aqui cada linha do campo é um parágrafo, e a posição conta letras do campo.

/** Um erro no campo, com a linha dele (para o "Ignorar", que guarda o lugar). */
export interface FieldRange {
  from: number
  to: number
  /** O texto da linha; issue.offset conta a partir do começo dela. */
  line: string
  issue: GrammarIssue
}

/** As linhas do texto e onde cada uma começa. */
export function linesIn(text: string): { start: number; text: string }[] {
  let start = 0
  return text.split('\n').map((line) => {
    const item = { start, text: line }
    start += line.length + 1
    return item
  })
}

/** Os erros já conhecidos, na ordem do texto. Dois que se cruzam: fica o primeiro. */
export function fieldRanges(text: string, issuesOf: (line: string) => GrammarIssue[] | undefined): FieldRange[] {
  const ranges: FieldRange[] = []
  for (const line of linesIn(text)) {
    const issues = [...(issuesOf(line.text) ?? [])].sort((a, b) => a.offset - b.offset)
    for (const issue of issues) {
      const from = line.start + issue.offset
      if (issue.length <= 0 || from < (ranges.at(-1)?.to ?? 0)) continue
      ranges.push({ from, to: from + issue.length, line: line.text, issue })
    }
  }
  return ranges
}

/** O texto em pedaços: os trechos com erro (range) e o que fica entre eles (null). */
export function segmentsOf(text: string, ranges: FieldRange[]): { text: string; range: FieldRange | null }[] {
  const segments: { text: string; range: FieldRange | null }[] = []
  let at = 0
  for (const range of ranges) {
    if (range.from > at) segments.push({ text: text.slice(at, range.from), range: null })
    segments.push({ text: text.slice(range.from, range.to), range })
    at = range.to
  }
  if (at < text.length) segments.push({ text: text.slice(at), range: null })
  return segments
}
