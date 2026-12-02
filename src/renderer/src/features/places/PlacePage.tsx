import { useEffect, useRef } from 'react'
import type { Place } from '../../../../shared/places'
import { eventTitle, type TimelineEvent } from '../../../../shared/timeline'
import type { SaveStatus } from '../../lib/useDraftSaver'
import { Appearances } from '../characters/Appearances'
import { InfoFields } from '../characters/InfoFields'
import { yearLabel } from '../timeline/timeline'
import styles from '../characters/CharacterPage.module.css'

// A ficha de um lugar: como a do personagem, mais simples (o design não tem tela de
// lugares). Tipo, nome, informações livres, aparições no texto, os eventos que acontecem
// lá (ligados na linha do tempo) e notas. Editados direto, sem botão de salvar: cada
// mudança vai para onChange, e o salvamento automático grava.
// Usa o mesmo CSS da ficha do personagem, para as duas ficarem iguais.

interface Props {
  place: Place
  status: SaveStatus
  /** Pôr o cursor no nome ao abrir (lugar que acabou de ser criado). */
  focusName: boolean
  /** "Eventos aqui": os eventos ligados a este lugar, na ordem da linha do tempo; null = ainda lendo. */
  events: TimelineEvent[] | null
  /** A palavra do ano do livro ('' = "Ano"). */
  yearWord: string
  onChange(next: Place): void
  /** Abre um evento na linha do tempo. */
  onOpenEvent(id: string): void
  onTrash(): void
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'Salvo',
  saving: 'Salvando…',
  failed: 'Não foi possível salvar'
}

export function PlacePage({ place, status, focusName, events, yearWord, onChange, onOpenEvent, onTrash }: Props) {
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (focusName) nameRef.current?.focus()
  }, [focusName])

  function set(changes: Partial<Place>) {
    onChange({ ...place, ...changes })
  }

  return (
    <div className={styles.page}>
      <article className={styles.sheet} aria-label="Ficha do lugar">
        <div className={styles.top}>
          <input
            className={styles.role}
            value={place.kind}
            maxLength={300}
            placeholder="Tipo (ex.: Cidade portuária)"
            aria-label="Tipo"
            onChange={(event) => set({ kind: event.target.value })}
          />
          <span className={styles.status} data-status={status} role="status">
            {STATUS_TEXT[status]}
          </span>
        </div>

        <div className={styles.heading}>
          <input
            ref={nameRef}
            className={styles.name}
            value={place.name}
            maxLength={300}
            placeholder="Nome do lugar"
            aria-label="Nome"
            onChange={(event) => set({ name: event.target.value })}
          />
        </div>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Informações</h2>
          <InfoFields fields={place.fields} onChange={(fields) => set({ fields })} />
        </section>

        <Appearances names={[place.name]} subject="o lugar" />

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Eventos aqui</h2>
          {events && events.length === 0 && (
            <p className={styles.appearNote}>
              Nenhum evento ainda. Na linha do tempo, ligue o lugar pelo painel do evento, em “Lugares”.
            </p>
          )}
          {events && events.length > 0 && (
            <ul className={styles.eventsHere}>
              {events.map((event) => (
                <li key={event.id}>
                  <button type="button" className={styles.eventHere} onClick={() => onOpenEvent(event.id)}>
                    <span className={styles.eventYear}>{yearLabel(event.year, yearWord)}</span>
                    <span className={styles.eventTitle}>{eventTitle(event)}</span>
                    {event.when.trim() && <span className={styles.appearMuted}>{event.when.trim()}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Notas</h2>
          <textarea
            className={styles.notes}
            value={place.notes}
            placeholder="O que você quiser lembrar sobre este lugar."
            aria-label="Notas"
            onChange={(event) => set({ notes: event.target.value })}
          />
        </section>

        <div className={styles.footer}>
          <button type="button" className={styles.trash} onClick={onTrash}>
            Excluir lugar
          </button>
        </div>
      </article>
    </div>
  )
}
