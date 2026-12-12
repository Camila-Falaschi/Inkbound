import { closeHistory } from '@tiptap/pm/history'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Extension } from '@tiptap/react'
import { doubleHyphenStart, EM_DASH } from '../../lib/em-dash'

// "--" vira travessão (—) nos editores de texto (ver as regras em lib/em-dash.ts).
//
// A troca entra no histórico como um passo só dela, para o Ctrl+Z de sempre desfazer
// só ela: o 2º hífen entra junto com o que se vinha digitando; a troca "--" → "—"
// fica separada; e o que se digitar depois começa outro passo. Assim:
//   - Ctrl+Z logo depois da troca devolve o "--";
//   - depois de escrever mais, o 1º Ctrl+Z desfaz o que veio depois e o 2º devolve o "--".
// O Backspace continua apagando o travessão (não devolve o "--").
// Não usa as "regras de digitação" do TipTap (que ficam desligadas nos editores):
// lá o Backspace logo depois da troca devolveria o "--".

export const EmDash = Extension.create({
  name: 'emDash',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('emDash'),
        props: {
          handleTextInput(view, from, to, text) {
            // Durante a composição de um acento (ex.: ~ + a), quem manda é o teclado.
            if (view.composing) return false
            // Só o caractere antes do cursor importa (no mesmo parágrafo).
            const $from = view.state.doc.resolve(from)
            const offset = $from.parentOffset
            const before = $from.parent.textBetween(Math.max(0, offset - 1), offset, undefined, '￼')
            if (doubleHyphenStart(before, text) === null) return false

            // 1) O hífen digitado, junto com o que se vinha digitando.
            view.dispatch(view.state.tr.insertText(text, from, to))
            // 2) A troca, num passo próprio do histórico. O cursor fica depois do "—".
            view.dispatch(closeHistory(view.state.tr.insertText(EM_DASH, from - 1, from + 1)).scrollIntoView())
            // 3) O que vier depois começa outro passo (uma mudança vazia só fecha o passo).
            view.dispatch(closeHistory(view.state.tr))
            return true
          }
        }
      })
    ]
  }
})
