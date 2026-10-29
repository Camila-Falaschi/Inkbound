import type { Fragment } from '../../../../shared/library-data'

/**
 * Um fragmento numa linha de texto: a palavra com o significado, a citação com a fonte
 * ("petricor — cheiro de chuva", "A esperança… — Emily Dickinson"); os outros, só o texto.
 * Usado na faixa da estante, nos fragmentos anexados às seeds e no "Guardar como seed".
 */
export function fragmentLine(fragment: Pick<Fragment, 'kind' | 'text' | 'source' | 'meaning'>): string {
  const extra = fragment.kind === 'word' ? fragment.meaning : fragment.kind === 'quote' ? fragment.source : ''
  return extra ? `${fragment.text} — ${extra}` : fragment.text
}
