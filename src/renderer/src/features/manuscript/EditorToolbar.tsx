import { useEditorState, type Editor } from '@tiptap/react'
import { CommentIcon, LinkIcon, RedoIcon, UndoIcon } from '../../components/icons'
import { GrammarMenu } from '../grammar/GrammarControls'
import styles from './EditorToolbar.module.css'

// Barra discreta de formatação, acima da folha (design: Main.dc.html).
// Os mesmos comandos funcionam pelo teclado: Ctrl+B, Ctrl+I, Ctrl+U, Ctrl+Z e Ctrl+Y.
//
// "onMouseDown + preventDefault" impede o botão de roubar o foco do texto:
// a seleção continua visível e dá para seguir digitando depois do clique.
// Com onComment, a barra ganha "Comentar" (Ctrl+M), e com onReference, "Referência"
// (Ctrl+L); os dois ligados com um trecho selecionado. Com grammar, o botão "Revisar"
// do corretor (G2), com o menu dele.
export function EditorToolbar({
  editor,
  onComment,
  onReference,
  grammar,
  children
}: {
  editor: Editor
  onComment?: () => void
  onReference?: () => void
  grammar?: boolean
  /** Botões só de uma tela, no fim da barra (ex.: "Tema", no Brainstorm). */
  children?: React.ReactNode
}) {
  // Lido de novo a cada mudança no editor (texto ou cursor). A barra só
  // redesenha quando algum destes valores muda.
  const state = useEditorState({
    editor,
    selector: (snapshot) => ({
      bold: snapshot.editor.isActive('bold'),
      italic: snapshot.editor.isActive('italic'),
      underline: snapshot.editor.isActive('underline'),
      canUndo: snapshot.editor.can().undo(),
      canRedo: snapshot.editor.can().redo(),
      hasSelection: !snapshot.editor.state.selection.empty
    })
  })

  return (
    <div role="toolbar" aria-label="Formatação" className={styles.toolbar}>
      <ToolButton
        label="Negrito (Ctrl+B)"
        pressed={state.bold}
        className={styles.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        N
      </ToolButton>
      <ToolButton
        label="Itálico (Ctrl+I)"
        pressed={state.italic}
        className={styles.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        I
      </ToolButton>
      <ToolButton
        label="Sublinhado (Ctrl+U)"
        pressed={state.underline}
        className={styles.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        S
      </ToolButton>

      <span className={styles.divider} />

      <ToolButton label="Desfazer (Ctrl+Z)" disabled={!state.canUndo} onClick={() => editor.chain().focus().undo().run()}>
        <UndoIcon />
      </ToolButton>
      <ToolButton label="Refazer (Ctrl+Y)" disabled={!state.canRedo} onClick={() => editor.chain().focus().redo().run()}>
        <RedoIcon />
      </ToolButton>

      {onComment && (
        <>
          <span className={styles.divider} />
          <ToolButton label="Comentar o trecho selecionado (Ctrl+M)" disabled={!state.hasSelection} onClick={onComment}>
            <CommentIcon />
          </ToolButton>
        </>
      )}
      {onReference && (
        <ToolButton
          label="Ligar o trecho selecionado a outro capítulo ou cena (Ctrl+L)"
          disabled={!state.hasSelection}
          onClick={onReference}
        >
          <LinkIcon size={15} />
        </ToolButton>
      )}
      {grammar && (
        <>
          <span className={styles.divider} />
          <GrammarMenu className={styles.button} />
        </>
      )}
      {children && (
        <>
          <span className={styles.divider} />
          {children}
        </>
      )}
    </div>
  )
}

export const toolButtonWithText = styles.withText ?? ''

interface ToolButtonProps {
  label: string
  /** Formatação ligada no ponto do cursor (ex.: o texto ali já está em negrito). */
  pressed?: boolean
  disabled?: boolean
  className?: string
  onClick(): void
  children: React.ReactNode
}

/** Um botão da barra. Com texto dentro, a classe toolButtonWithText dá a largura. */
export function ToolButton({ label, pressed, disabled, className, onClick, children }: ToolButtonProps) {
  return (
    <button
      type="button"
      className={`${styles.button} ${className ?? ''}`}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
