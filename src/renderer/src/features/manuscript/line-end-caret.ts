import { Plugin, PluginKey } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { Extension } from '@tiptap/react'

// O cursor que pulava para a linha de baixo (anotado com ela em 2026-12-17, no Brainstorm).
//
// Escrevendo no meio de um parágrafo, quando um espaço cai bem no fim de uma linha, o lugar
// do cursor (logo depois do espaço) é o mesmo nas duas pontas da quebra: no fim da linha de
// cima e no começo da de baixo. O Chromium escolhe desenhar o cursor embaixo. Aí a letra
// seguinte, quando cabe na linha de cima, aparece lá, e o cursor volta: parece pular.
// Não é do editor: uma caixa editável comum do Chromium faz igual (conferido no app de
// teste), e o jeito de mostrar a quebra (text-wrap, white-space) não muda nada.
//
// Depois de uma mudança no texto que deixa o cursor assim, ele é levado para o fim da linha
// de cima, onde está o que se acabou de escrever. A posição no texto não muda (a próxima
// letra entra no mesmo lugar): muda só onde o cursor aparece. O único jeito de escolher a
// ponta da quebra é o Selection.modify com "lineboundary" (fim da linha).

/** Um espaço comum ou o espaço que não quebra. */
const SPACES = new Set([' ', '\u00a0'])

interface CaretPlace {
  /** O caractere logo antes do cursor, no mesmo parágrafo ('' se o cursor está no começo). */
  charBefore: string
  /** Se há texto depois do cursor, no mesmo parágrafo. */
  hasTextAfter: boolean
  /** O alto da linha da letra antes do cursor e o da letra depois, em pixels da tela. */
  topBefore: number
  topAfter: number
}

/**
 * Se o cursor está logo depois de um espaço que termina uma linha, no meio do parágrafo
 * (a letra antes dele numa linha e a depois na de baixo): é aí que o Chromium o desenha
 * na linha errada.
 */
export function caretAfterSpaceAtLineEnd({ charBefore, hasTextAfter, topBefore, topAfter }: CaretPlace): boolean {
  return SPACES.has(charBefore) && hasTextAfter && topAfter > topBefore + 2
}

export const LineEndCaret = Extension.create({
  name: 'lineEndCaret',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('lineEndCaret'),
        view: () => ({
          update(view, previous) {
            if (view.state.doc.eq(previous.doc)) return // só depois de o texto mudar
            if (!view.hasFocus() || view.composing) return
            if (caretNeedsMoving(view)) keepCaretOnLine(view)
          }
        })
      })
    ]
  }
})

function caretNeedsMoving(view: EditorView): boolean {
  const { selection } = view.state
  if (!selection.empty) return false
  const { $head, head } = selection
  if (!$head.parent.isTextblock) return false
  const offset = $head.parentOffset
  const charBefore = offset > 0 ? $head.parent.textBetween(offset - 1, offset, undefined, '\ufffc') : ''
  const hasTextAfter = offset < $head.parent.content.size
  if (!SPACES.has(charBefore) || !hasTextAfter) return false // não precisa medir
  try {
    const before = view.coordsAtPos(head, -1)
    const after = view.coordsAtPos(head, 1)
    return caretAfterSpaceAtLineEnd({ charBefore, hasTextAfter, topBefore: before.top, topAfter: after.top })
  } catch {
    return false
  }
}

/** Leva o cursor do navegador para o fim da linha de cima, sem mudar a posição no texto. */
function keepCaretOnLine(view: EditorView): void {
  const selection = view.dom.ownerDocument.getSelection()
  if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) return
  const node = selection.focusNode
  const offset = selection.focusOffset
  if (!node) return
  const head = view.state.selection.head
  // Um passo para trás (antes do espaço, ainda na linha de cima) e depois até o fim dessa
  // linha, que é logo depois do espaço: o mesmo lugar, agora do lado de cima da quebra.
  selection.modify('move', 'backward', 'character')
  selection.modify('move', 'forward', 'lineboundary')
  // Se por algum motivo o navegador levou o cursor para outro lugar, ele volta para onde estava.
  if (positionOf(view, selection.focusNode, selection.focusOffset) !== head) selection.collapse(node, offset)
}

function positionOf(view: EditorView, node: Node | null, offset: number): number | null {
  if (!node || !view.dom.contains(node)) return null
  try {
    return view.posAtDOM(node, offset)
  } catch {
    return null
  }
}
