import { useEffect, useId, useRef } from 'react'
import { Button } from './Button'
import styles from './ConfirmDialog.module.css'

// Caixa de confirmação para ações destrutivas (design: States.dc.html, "Delete").
// Usa o <dialog> nativo do navegador, que já cuida do principal:
// escurece o fundo, prende o foco do teclado dentro da caixa e fecha com Esc.
// O primeiro botão (o seguro, "cancelar") recebe o foco: um Enter distraído não destrói nada.

interface ConfirmDialogProps {
  open: boolean
  title: string
  children: React.ReactNode
  cancelLabel: string
  confirmLabel: string
  busyLabel: string // texto do botão enquanto a ação acontece
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  const { open, title, children, cancelLabel, confirmLabel, busyLabel, busy, onCancel, onConfirm } = props
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  // O <dialog> é aberto e fechado por métodos (showModal/close), não por atributo.
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      // Esc: em vez de o navegador fechar sozinho, avisamos quem controla o "open".
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      <div className={styles.body}>{children}</div>
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy}>
          {busy ? busyLabel : confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
