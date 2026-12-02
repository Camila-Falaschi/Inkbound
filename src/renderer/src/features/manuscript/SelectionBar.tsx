import { useEditorState, type Editor } from '@tiptap/react'
import { useLayoutEffect, useState } from 'react'
import styles from './SelectionBar.module.css'

// A barrinha flutuante do modo foco (CommentAdd.dc.html, "floating selection toolbar"):
// sem a barra de formatação, ela aparece logo acima do trecho selecionado, com negrito,
// itálico, Comentar e Referência. Fica dentro da folha (position: relative), como os
// quadrinhos dos comentários. "onMouseDown + preventDefault" nos botões mantém a seleção.

interface Props {
  editor: Editor
  paper: React.RefObject<HTMLElement | null>
  onComment(): void
  onReference(): void
}

export function SelectionBar({ editor, paper, onComment, onReference }: Props) {
  const state = useEditorState({
    editor,
    selector: (snapshot) => ({
      from: snapshot.editor.state.selection.from,
      to: snapshot.editor.state.selection.to,
      empty: snapshot.editor.state.selection.empty,
      focused: snapshot.editor.isFocused,
      bold: snapshot.editor.isActive('bold'),
      italic: snapshot.editor.isActive('italic')
    })
  })
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null)
  const show = !state.empty && state.focused

  // Acima do começo do trecho, sem passar da borda esquerda da folha.
  useLayoutEffect(() => {
    const box = paper.current
    if (!show || !box) {
      setPlace(null)
      return
    }
    const rect = box.getBoundingClientRect()
    const start = editor.view.coordsAtPos(state.from)
    setPlace({ top: start.top - rect.top - 44, left: Math.max(16, start.left - rect.left) })
  }, [show, state.from, state.to, editor, paper])

  if (!show || !place) return null
  return (
    <div role="toolbar" aria-label="Seleção" className={styles.bar} style={{ top: place.top, left: place.left }}>
      <Tool label="Negrito (Ctrl+B)" pressed={state.bold} onClick={() => editor.chain().focus().toggleBold().run()}>
        <b>N</b>
      </Tool>
      <Tool label="Itálico (Ctrl+I)" pressed={state.italic} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <i>I</i>
      </Tool>
      <span className={styles.divider} aria-hidden="true" />
      <Tool label="Comentar (Ctrl+M)" onClick={onComment}>
        Comentar
      </Tool>
      <Tool label="Referência (Ctrl+L)" onClick={onReference}>
        Referência
      </Tool>
    </div>
  )
}

function Tool(props: { label: string; pressed?: boolean; onClick(): void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      className={styles.tool}
      aria-label={props.label}
      title={props.label}
      aria-pressed={props.pressed}
      onMouseDown={(event) => event.preventDefault()}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  )
}
