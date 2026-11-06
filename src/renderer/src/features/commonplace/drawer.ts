import type { Fragment } from '../../../../shared/library-data'
import type { RichTextNode } from '../../../../shared/rich-text'
import { matchesSearch } from '../../lib/search'
import type { SliceJSON } from '../brainstorm/selection'

// Funções puras da gaveta do Commonplace nos editores (testes em drawer.test.ts).
// O que entra no texto é só o texto do fragmento: a fonte de uma citação e o
// significado de uma palavra continuam no Commonplace. Linhas quebradas (Shift+Enter
// no Commonplace) viram quebras de linha dentro do mesmo parágrafo, como num poema.

/** Os fragmentos que batem com a busca (no texto, na fonte ou no significado). Busca vazia: todos. */
export function filterFragments<T extends Pick<Fragment, 'text' | 'source' | 'meaning'>>(
  fragments: T[],
  query: string
): T[] {
  if (query.trim() === '') return fragments
  return fragments.filter((fragment) =>
    [fragment.text, fragment.source, fragment.meaning].some((field) => matchesSearch(field, query))
  )
}

/**
 * O fragmento como trecho do editor, para "Inserir": um parágrafo "aberto" (ele se
 * junta ao parágrafo onde o cursor está, como ao colar uma frase).
 */
export function fragmentSlice(fragment: Pick<Fragment, 'text'>): SliceJSON {
  const content: RichTextNode[] = []
  fragment.text.split('\n').forEach((line, index) => {
    if (index > 0) content.push({ type: 'hardBreak' })
    if (line !== '') content.push({ type: 'text', text: line })
  })
  return { content: [{ type: 'paragraph', content }], openStart: 1, openEnd: 1 }
}

/** O fragmento em HTML, para arrastar até o texto (o editor lê o HTML ao soltar). */
export function fragmentDragHtml(fragment: Pick<Fragment, 'text'>): string {
  const lines = fragment.text.split('\n').map(escapeHtml)
  return `<p>${lines.join('<br>')}</p>`
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
