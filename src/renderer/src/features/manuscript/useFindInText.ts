import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { Editor } from '@tiptap/react'
import { useEffect, useRef } from 'react'
import { SEPARATOR_LINE } from '../../../../shared/rich-text'
import { findInText } from '../../../../shared/search'
import { useNavigation } from '../../navigation/NavigationProvider'

// Abrir o manuscrito num trecho achado pela busca rápida (Ctrl+K, etapa D2): a rota traz
// o texto procurado e o parágrafo. Quando ele está neste texto, a folha rola até lá e o
// trecho fica selecionado (marcado). Uma vez só por pedido, como o "Ir ao trecho" dos
// comentários.

export function useFindInText(editor: Editor) {
  const { route } = useNavigation()
  const findText = route.name === 'book' && route.view === 'manuscript' ? route.findText : undefined
  const findParagraph = route.name === 'book' && route.view === 'manuscript' ? route.findParagraph : undefined
  const handled = useRef<string | null>(null)

  useEffect(() => {
    if (!findText || !findParagraph) return
    const key = `${findParagraph}:${findText}`
    if (handled.current === key) return
    const range = rangeInParagraph(editor.state.doc, findParagraph, findText)
    if (!range) return
    handled.current = key
    editor.chain().focus().setTextSelection(range).run()
    const { node } = editor.view.domAtPos(range.from)
    const element = node instanceof Element ? node : node.parentElement
    element?.scrollIntoView({ block: 'center' })
  }, [editor, findText, findParagraph])
}

/**
 * Onde está o texto procurado dentro de um parágrafo (1 = o primeiro), em posições do
 * editor; null se não está mais lá. O texto do parágrafo é montado como no main
 * (Shift+Enter vira espaço), guardando a posição de cada letra.
 */
export function rangeInParagraph(doc: ProseMirrorNode, paragraph: number, query: string): { from: number; to: number } | null {
  // O parágrafo N, contado como no main: a linha que separa ideias não conta (ver
  // paragraphNumbers em shared/rich-text.ts).
  if (paragraph < 1) return null
  let start = 0
  let block: ProseMirrorNode | null = null
  let number = 0
  for (let index = 0; index < doc.childCount; index++) {
    const child = doc.child(index)
    if (child.type.name !== SEPARATOR_LINE && ++number === paragraph) {
      block = child
      break
    }
    start += child.nodeSize
  }
  if (!block) return null
  let text = ''
  const positions: number[] = [] // positions[i] = a posição no editor da letra i do texto
  block.descendants((node, pos) => {
    const at = start + 1 + pos // +1: entra no parágrafo
    if (node.isText && node.text) {
      for (let offset = 0; offset < node.text.length; offset++) positions.push(at + offset)
      text += node.text
    } else if (node.type.name === 'hardBreak') {
      positions.push(at)
      text += ' '
    }
  })
  const found = findInText(text, query)
  if (!found) return null
  return { from: positions[found.start]!, to: positions[found.end - 1]! + 1 }
}
