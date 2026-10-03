import { useEffect, useId, useRef } from 'react'
import { Button } from './Button'
import styles from './ConfirmDialog.module.css'

// Caixa de diálogo com uma decisão (design: States.dc.html, "Delete" e "Backup didn't run").
// Usa o <dialog> nativo do navegador, que já cuida do principal:
// escurece o fundo, prende o foco do teclado dentro da caixa e fecha com Esc.
// O primeiro botão (o secundário, normalmente o seguro) recebe o foco:
// um Enter distraído não confirma nada.

interface ConfirmDialogProps {
  open: boolean
  title: string
  children: React.ReactNode
  secondaryLabel: string // ex.: "Manter livro"
  onSecondary: () => void
  confirmLabel: string // ex.: "Mover para a lixeira"
  busyLabel: string // texto do botão enquanto a ação acontece
  busy: boolean
  onConfirm: () => void
  /** Esc: fecha sem decidir nada. */
  onClose: () => void
  /** "danger" (vermelho) para ações destrutivas; "primary" para as demais. */
  confirmVariant?: 'danger' | 'primary'
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  const { open, title, children, busy, onClose, confirmVariant = 'danger' } = props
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
        if (!busy) onClose()
      }}
    >
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      <div className={styles.body}>{children}</div>
      <div className={styles.actions}>
        <Button variant="secondary" onClick={props.onSecondary} disabled={busy}>
          {props.secondaryLabel}
        </Button>
        <Button variant={confirmVariant} onClick={props.onConfirm} disabled={busy}>
          {busy ? props.busyLabel : props.confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
