// "--" vira travessão (—) enquanto se escreve, em todos os textos do app (ajuste 11,
// 2026-12-12). É a única troca automática: o resto nunca muda sozinho.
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
      if (from !== null && to === from + 2 && field.value.slice(from, to) === '--') field.setSelectionRange(to, to)
      return
    }

    if (event.inputType !== 'insertText' || event.data === null) return
    const caret = field.selectionStart
    if (caret === null || caret !== field.selectionEnd) return

    // O texto antes do que foi digitado (o que foi digitado já está no campo).
    const typedStart = caret - event.data.length
    const start = doubleHyphenStart(field.value.slice(0, typedStart), event.data)
    if (start === null) return
    field.setSelectionRange(start, caret)
    root.execCommand('insertText', false, EM_DASH)
  }

  // Na fase de "subida", depois do React: quando chega aqui, o React já guardou o
  // "--", e a troca vira uma mudança nova, que ele também recebe.
  root.addEventListener('input', onInput)
  return () => root.removeEventListener('input', onInput)
}
