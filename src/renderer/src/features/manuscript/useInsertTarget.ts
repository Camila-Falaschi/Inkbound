import { closeHistory } from '@tiptap/pm/history'
import { Slice } from '@tiptap/pm/model'
import { Selection } from '@tiptap/pm/state'
import type { Editor } from '@tiptap/react'
import { useEffect, useRef } from 'react'
import { sliceForManuscript } from '../brainstorm/selection'
import { registerTextInserter } from './open-text'

/**
 * Deixa o editor receber trechos de fora dele ("Trazer para o manuscrito", no
 * Brainstorm ao lado; "Inserir", na gaveta do Commonplace). Usado pela folha do
 * manuscrito e pelo conto de uma seed (só um deles está aberto por vez).
 *
 * O trecho entra no cursor, como ao colar, se a pessoa já clicou no texto desta
 * página; senão, no fim do texto, como parágrafo novo (e não grudado no último
 * parágrafo). Depois o cursor fica logo depois do trecho, e Ctrl+Z desfaz como
 * qualquer edição. Quem pôs o trecho recebe uma função que desfaz (ver UndoInsert).
 */
export function useInsertTarget(editor: Editor): void {
  // Se a pessoa já pôs o cursor no texto desta página (clique ou Tab). Antes disso,
  // o cursor do editor fica parado no começo do texto, sem ela ter escolhido.
  const cursorChosen = useRef(false)
  // O foco que o próprio "Trazer" dá ao editor não conta como escolha: senão, depois
  // de um Desfazer (que devolve o cursor ao começo), o próximo trecho entraria lá.
  const focusingOurselves = useRef(false)

  // Escolher o cursor: chegar ao texto com Tab (foco), clicar nele ou usar uma tecla
  // dentro dele. Só o foco não basta: depois de um "Inserir", o editor já está com o
  // foco, e clicar em outro ponto do texto não dispara o foco de novo.
  useEffect(() => {
    const choose = () => {
      if (!focusingOurselves.current) cursorChosen.current = true
    }
    const dom = editor.view.dom
    editor.on('focus', choose)
    dom.addEventListener('mousedown', choose)
    dom.addEventListener('keydown', choose)
    return () => {
      editor.off('focus', choose)
      dom.removeEventListener('mousedown', choose)
      dom.removeEventListener('keydown', choose)
    }
  }, [editor])

  useEffect(
    () =>
      registerTextInserter((piece) => {
        // Só a formatação que este editor conhece (ver sliceForManuscript).
        const slice = Slice.fromJSON(editor.schema, sliceForManuscript(piece, Object.keys(editor.schema.marks)))
        const { tr } = editor.state
        if (cursorChosen.current) {
          tr.replaceSelection(slice)
        } else {
          // Parágrafos inteiros (um trecho do meio de um parágrafo vem "aberto", para
          // se juntar a outro parágrafo; fechado, ele vira um parágrafo só dele).
          const paragraphs = new Slice(slice.content, 0, 0)
          const end = tr.doc.content.size
          tr.replace(editor.isEmpty ? 0 : end, end, paragraphs) // página vazia: no lugar da linha vazia
          tr.setSelection(Selection.atEnd(tr.doc))
        }
        // Um passo só do Ctrl+Z, separado do que foi digitado antes (closeHistory).
        editor.view.dispatch(closeHistory(tr).scrollIntoView())
        // O cursor fica onde o trecho terminou. view.focus() avisa do foco na hora
        // (o focus() do TipTap espera o próximo quadro), então a marcação acima vale.
        focusingOurselves.current = true
        editor.view.focus()
        focusingOurselves.current = false

        // O Desfazer de quem pôs o trecho: só se o texto não mudou desde então,
        // senão desfaria outra coisa (o que a pessoa escreveu depois).
        const after = editor.state.doc
        return () => {
          if (editor.isDestroyed || !editor.state.doc.eq(after)) return false
          editor.commands.undo()
          return true
        }
      }),
    [editor]
  )
}
