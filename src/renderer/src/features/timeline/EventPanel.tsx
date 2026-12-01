import { useEffect, useRef, useState } from 'react'
import { MAX_YEAR, type TimelineEvent } from '../../../../shared/timeline'
import { CloseIcon } from '../../components/icons'
import type { SaveStatus } from '../../lib/useDraftSaver'
import styles from './TimelineScreen.module.css'

// O painel do evento escolhido (Timeline.dc.html, "Event"): título, ano, uma data mais
// precisa e notas, editados direto e salvos sozinhos. As ligações com personagens,
// capítulos e lugares vêm no T2.

interface Props {
  event: TimelineEvent
  status: SaveStatus
  /** Pôr o cursor no título ao abrir (evento que acabou de ser criado). */
  focusTitle: boolean
  onChange(next: TimelineEvent): void
  onClose(): void
  onTrash(): void
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'Salvo',
  saving: 'Salvando…',
  failed: 'Não foi possível salvar'
}

export function EventPanel({ event, status, focusTitle, onChange, onClose, onTrash }: Props) {
  const titleRef = useRef<HTMLInputElement>(null)
  // O ano como ela está digitando ("-", "-3"...): só vira número quando é um número inteiro.
  const [yearText, setYearText] = useState(String(event.year))
  const yearValid = /^-?\d{1,10}$/.test(yearText.trim()) && Math.abs(Number(yearText)) <= MAX_YEAR

  useEffect(() => {
    if (focusTitle) titleRef.current?.focus()
  }, [focusTitle])

  return (
    <aside
      aria-label="Evento"
      className={styles.panel}
      onKeyDown={(keyEvent) => {
        if (keyEvent.key === 'Escape') {
          keyEvent.preventDefault()
          onClose()
        }
      }}
    >
      <div className={styles.panelHead}>
        <span className={styles.panelLabel}>Evento</span>
        <button type="button" className={styles.close} aria-label="Fechar o painel" onClick={onClose}>
          <CloseIcon size={14} />
        </button>
      </div>

      <label className={styles.field}>
        <span>Título</span>
        <input
          ref={titleRef}
          className={styles.titleInput}
          value={event.title}
          maxLength={300}
          placeholder="O que aconteceu"
          onChange={(change) => onChange({ ...event, title: change.target.value })}
        />
      </label>

      <div className={styles.fieldRow}>
        <label className={styles.field} style={{ flex: 1 }}>
          <span>Ano</span>
          <input
            value={yearText}
            inputMode="numeric"
            aria-invalid={!yearValid || undefined}
            title="Um número inteiro; pode ser negativo (antes do ano 0)"
            onChange={(change) => {
              const text = change.target.value
              setYearText(text)
              if (/^-?\d{1,10}$/.test(text.trim()) && Math.abs(Number(text)) <= MAX_YEAR) {
                onChange({ ...event, year: Number(text) })
              }
            }}
            onBlur={() => setYearText(String(event.year))}
          />
        </label>
        <label className={styles.field} style={{ flex: 1.4 }}>
          <span>Mais preciso</span>
          <input
            value={event.when}
            maxLength={300}
            placeholder="ex.: fim do outono"
            onChange={(change) => onChange({ ...event, when: change.target.value })}
          />
        </label>
      </div>

      <label className={styles.field}>
        <span>Notas</span>
        <textarea
          className={styles.notes}
          value={event.notes}
          placeholder="O que é importante lembrar sobre este evento."
          onChange={(change) => onChange({ ...event, notes: change.target.value })}
        />
      </label>

      <div className={styles.spacer} />
      <div className={styles.panelFoot}>
        <span className={styles.status} data-status={status} role="status">
          {STATUS_TEXT[status]}
        </span>
        <button type="button" className={styles.trash} onClick={onTrash}>
          Excluir evento
        </button>
      </div>
    </aside>
  )
}
