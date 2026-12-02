import { useState } from 'react'
import { MAX_YEAR } from '../../../../shared/timeline'
import { CloseIcon } from '../../components/icons'
import type { SaveStatus } from '../../lib/useDraftSaver'
import styles from './TimelineScreen.module.css'

// O painel do marco "A história começa": o ano dele (salvo sozinho), "Abrir o
// capítulo 1" e "Tirar o marco" (com Desfazer).

interface Props {
  year: number
  /** A palavra do ano do livro ('' = "Ano"), para o nome do campo. */
  yearWord: string
  status: SaveStatus
  /** null = o livro ainda não tem capítulo para abrir. */
  onOpenChapter: (() => void) | null
  onChange(year: number): void
  onClose(): void
  onRemove(): void
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'Salvo',
  saving: 'Salvando…',
  failed: 'Não foi possível salvar'
}

export function StartPanel({ year, yearWord, status, onOpenChapter, onChange, onClose, onRemove }: Props) {
  // O ano como ela está digitando ("-", "-3"...): só vira número quando é um número inteiro.
  const [yearText, setYearText] = useState(String(year))
  const valid = (text: string) => /^-?\d{1,10}$/.test(text.trim()) && Math.abs(Number(text)) <= MAX_YEAR

  return (
    <aside
      aria-label="A história começa"
      className={styles.panel}
      onKeyDown={(keyEvent) => {
        if (keyEvent.key === 'Escape') {
          keyEvent.preventDefault()
          onClose()
        }
      }}
    >
      <div className={styles.panelHead}>
        <span className={styles.panelLabel}>A história começa</span>
        <button type="button" className={styles.close} aria-label="Fechar o painel" onClick={onClose}>
          <CloseIcon size={14} />
        </button>
      </div>

      <p className={styles.panelText}>
        O livro começa neste ano. Os eventos de antes ficam acima do marco; os deste ano em diante acontecem durante a
        história.
      </p>

      <label className={styles.field}>
        <span>{yearWord.trim() || 'Ano'}</span>
        <input
          value={yearText}
          inputMode="numeric"
          aria-invalid={!valid(yearText) || undefined}
          title="Um número inteiro; pode ser negativo (antes do ano 0)"
          onChange={(change) => {
            const text = change.target.value
            setYearText(text)
            if (valid(text)) onChange(Number(text))
          }}
          onBlur={() => setYearText(String(year))}
        />
      </label>

      {onOpenChapter && (
        <button type="button" className={styles.secondaryButton} onClick={onOpenChapter}>
          Abrir o capítulo 1
        </button>
      )}

      <div className={styles.spacer} />
      <div className={styles.panelFoot}>
        <span className={styles.status} data-status={status} role="status">
          {STATUS_TEXT[status]}
        </span>
        <button type="button" className={styles.trash} onClick={onRemove}>
          Tirar o marco
        </button>
      </div>
    </aside>
  )
}
