import { isSeparatorText, SEPARATOR_TEXT } from '../../../shared/separator-text'

// "--" vira travessão (—) enquanto se escreve, em todos os textos do app (ajuste 11,
// 2026-12-12). A outra troca automática são os cinco hífens que viram a linha que separa
// ideias (nos editores, ver manuscript/separator-line.ts; em alguns campos simples, aqui).
// Ctrl+Z logo depois desfaz a troca e devolve o "--".
//
// Os editores de texto (manuscrito, Lado a lado, Brainstorm, conto da quest) usam a
// extensão de manuscript/em-dash-extension.ts; os campos simples (ideia, títulos,
// fragmentos, notas, comentários, fichas, buscas...) usam installEmDashInFields, aqui.

export const EM_DASH = '—'

/**
 * Onde começa o "--" que acabou de se formar, ou null se não se formou nenhum.
 * `before` é o texto antes do que foi digitado; `typed`, o que foi digitado agora.
 * Só um hífen digitado logo depois de outro forma o par: "—" seguido de "-" não
 * vira nada (assim "---" fica "—-", e não dois travessões).
 */
export function doubleHyphenStart(before: string, typed: string): number | null {
  return typed === '-' && before.endsWith('-') ? before.length - 1 : null
}

/** Quantos hífens fazem a linha. */
export const HYPHENS_FOR_LINE = 5

/**
 * Se o parágrafo vira a linha com o que acabou de ser digitado. `before` e `after`
 * são o texto do parágrafo antes e depois do cursor; `typed`, o que foi digitado.
 */
export function makesSeparatorLine(before: string, typed: string, after: string): boolean {
  if (typed !== '-' || after !== '') return false
  return (before + typed).replaceAll(EM_DASH, '--') === '-'.repeat(HYPHENS_FOR_LINE)
}

/** O atributo dos campos em que os cinco hífens viram a linha (ajuste 36). */
export const SEPARATOR_FIELD = { 'data-separator-line': '' }

/** Os campos de uma linha que recebem a troca (os de texto e os de busca). */
const TEXT_INPUT_TYPES = new Set(['text', 'search'])

/**
 * Liga a troca em todos os campos simples da página (textarea e input de texto),
 * com um ouvinte só. A troca usa execCommand('insertText'), que é como se a
 * pessoa tivesse digitado o "—": o Ctrl+Z do próprio campo desfaz a troca, e o
 * React fica sabendo do texto novo pelo evento "input" de sempre.
 * Devolve a função que desliga.
 */
export function installEmDashInFields(root: Document): () => void {
  function onInput(event: Event): void {
    const field = event.target
    const isField =
      field instanceof HTMLTextAreaElement ||
      (field instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(field.type))
    if (!isField || field.readOnly || !(event instanceof InputEvent)) return

    // O Ctrl+Z da troca devolve o "--" selecionado (o campo seleciona o que voltou),
    // e a próxima letra apagaria os hífens: o cursor vai para depois deles.
    if (event.inputType === 'historyUndo') {
      const { selectionStart: from, selectionEnd: to } = field
      if (from === null || to === null) return
      const back = field.value.slice(from, to)
      if (back === '--' || (from !== to && back.replaceAll(EM_DASH, '--') === '-'.repeat(HYPHENS_FOR_LINE))) {
        field.setSelectionRange(to, to)
      }
      return
    }

    if (event.inputType !== 'insertText' || event.data === null) return
    const caret = field.selectionStart
    if (caret === null || caret !== field.selectionEnd) return

    // O texto antes do que foi digitado (o que foi digitado já está no campo).
    const typedStart = caret - event.data.length

    // Os cinco hífens sozinhos numa linha: a fileira de traços, e o cursor desce.
    if ('separatorLine' in field.dataset) {
      const lineStart = field.value.lastIndexOf('\n', typedStart - 1) + 1
      const rest = field.value.slice(caret)
      if (makesSeparatorLine(field.value.slice(lineStart, typedStart), event.data, rest.split('\n', 1)[0]!)) {
        // Já há uma linha vazia embaixo: usa essa, em vez de abrir outra.
        const emptyBelow = /^\n(\n|$)/.test(rest)
        field.setSelectionRange(lineStart, caret)
        root.execCommand('insertText', false, emptyBelow ? SEPARATOR_TEXT : `${SEPARATOR_TEXT}\n`)
        if (emptyBelow) field.setSelectionRange(field.selectionEnd! + 1, field.selectionEnd! + 1)
        return
      }
    }

    const start = doubleHyphenStart(field.value.slice(0, typedStart), event.data)
    if (start === null) return
    field.setSelectionRange(start, caret)
    root.execCommand('insertText', false, EM_DASH)
  }

  // Backspace no fim da fileira apaga ela inteira, e não um traço de cada vez.
  function onBeforeInput(event: InputEvent): void {
    const field = event.target
    if (event.inputType !== 'deleteContentBackward' || !(field instanceof HTMLTextAreaElement)) return
    if (!('separatorLine' in field.dataset) || field.selectionStart !== field.selectionEnd) return
    const caret = field.selectionStart
    const lineStart = field.value.lastIndexOf('\n', caret - 1) + 1
    if (caret === 0 || !isSeparatorText(field.value.slice(lineStart, caret))) return
    event.preventDefault()
    field.setSelectionRange(lineStart, caret)
    root.execCommand('delete')
  }

  // Na fase de "subida", depois do React: quando chega aqui, o React já guardou o
  // "--", e a troca vira uma mudança nova, que ele também recebe.
  root.addEventListener('input', onInput)
  root.addEventListener('beforeinput', onBeforeInput)
  return () => {
    root.removeEventListener('input', onInput)
    root.removeEventListener('beforeinput', onBeforeInput)
  }
}
