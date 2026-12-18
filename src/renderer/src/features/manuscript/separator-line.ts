import { closeHistory } from '@tiptap/pm/history'
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { Extension } from '@tiptap/react'
import { EM_DASH } from '../../lib/em-dash'

// A linha que separa ideias (item 21 do ROADMAP, 2026-12-18, a pedido dela): cinco
// hífens sozinhos num parágrafo viram uma linha fina de uma margem à outra, e o cursor
// desce para a linha de baixo, pronto para continuar. É só um atalho para o que vem
// daqui em diante: os riscos que ela já tinha feito à mão continuam como estão.
//
// O "--" vira travessão enquanto se digita (em-dash-extension.ts), então os cinco
// hífens chegam aqui como "——-": a conta é feita com cada "—" valendo dois hífens.
// Só vale com o parágrafo vazio fora os hífens; no meio de uma frase, eles continuam
// travessões.
//
// Como no travessão, a troca entra no histórico como um passo só dela: Ctrl+Z logo
// depois devolve os hífens.
//
// A linha em si é a do pacote do TipTap (horizontalRule, ligada em extensions.ts).
// A regra de digitação dele ("---" vira linha) não vale aqui: as regras de digitação
// do TipTap ficam desligadas nos editores (ver useSceneText.ts).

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

/** O que a troca usa do editor (assim os testes passam um editor de mentira). */
type TypingView = Pick<EditorView, 'state' | 'dispatch' | 'composing'>

/**
 * Se o que foi digitado completa os cinco hífens, troca o parágrafo pela linha e
 * devolve true; senão, não mexe em nada e devolve false (o texto entra normalmente).
 */
export function typeSeparatorLine(view: TypingView, from: number, to: number, text: string): boolean {
  // Durante a composição de um acento (ex.: ~ + a), quem manda é o teclado.
  if (view.composing || from !== to) return false
  const { schema } = view.state
  const line = schema.nodes['horizontalRule']
  const paragraph = schema.nodes['paragraph']
  const $from = view.state.doc.resolve(from)
  if (!line || !paragraph || $from.parent.type !== paragraph || $from.depth !== 1) return false
  const block = $from.parent
  const before = block.textBetween(0, $from.parentOffset, undefined, '\uFFFC')
  const after = block.textBetween($from.parentOffset, block.content.size, undefined, '\uFFFC')
  if (!makesSeparatorLine(before, text, after)) return false

  // 1) O hífen digitado, junto com o que se vinha digitando.
  view.dispatch(view.state.tr.insertText(text, from, to))
  // 2) A troca, num passo próprio do histórico: o parágrafo vira a linha, e o cursor
  //    vai para o parágrafo de baixo (o vazio que já estava ali, ou um novo).
  const $typed = view.state.doc.resolve(from + text.length)
  const start = $typed.before()
  const next = view.state.doc.nodeAt($typed.after())
  const tr = view.state.tr.replaceWith(start, $typed.after(), line.create())
  if (!(next && next.type === paragraph && next.content.size === 0)) tr.insert(start + 1, paragraph.create())
  tr.setSelection(TextSelection.create(tr.doc, start + 2))
  view.dispatch(closeHistory(tr).scrollIntoView())
  // 3) O que vier depois começa outro passo (uma mudança vazia só fecha o passo).
  view.dispatch(closeHistory(view.state.tr))
  return true
}

export const SeparatorLine = Extension.create({
  name: 'separatorLine',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('separatorLine'),
        props: {
          handleTextInput: (view, from, to, text) => typeSeparatorLine(view, from, to, text)
        }
      })
    ]
  }
})
