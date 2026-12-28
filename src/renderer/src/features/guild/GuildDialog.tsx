import { useLayoutEffect, useRef } from 'react'
import { CloseIcon } from '../../components/icons'
import styles from './GuildDialog.module.css'

// A folha por cima da Guild (a carteirinha, a edição, colar uma lista, trocar a bandeira).
// É o <dialog> do navegador: prende o Tab dentro e escurece o fundo. Esc e o "×" fecham;
// clicar fora só fecha quando não há nada escrito para perder (closeOutside).

interface GuildDialogProps {
  label: string
  /** 'card' = a carteirinha, sem margens próprias. */
  look?: 'sheet' | 'card'
  closeOutside?: boolean
  onClose(): void
  children: React.ReactNode
}

export function GuildDialog({ label, look = 'sheet', closeOutside = true, onClose, children }: GuildDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    // Sem um campo pedindo o cursor, o foco fica na folha, e não no "×".
    if (!dialog.querySelector('[data-first]')) dialog.focus()
    else dialog.querySelector<HTMLElement>('[data-first]')?.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      data-look={look}
      aria-label={label}
      tabIndex={-1}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // Se o navegador fechar mesmo assim, a tela fica sabendo.
      onClose={() => {
        if (!ref.current?.open) onClose()
      }}
      // No apertar do botão, e não no clique: selecionar texto e soltar fora não fecha.
      onMouseDown={(event) => {
        if (closeOutside && event.target === event.currentTarget) onClose()
      }}
    >
      <div className={styles.body}>
        <button type="button" className={styles.close} aria-label="Fechar" title="Fechar (Esc)" onClick={onClose}>
          <CloseIcon size={13} />
        </button>
        {children}
      </div>
    </dialog>
  )
}
