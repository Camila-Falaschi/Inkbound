import { useEffect, useRef, useState } from 'react'
import { characterName, type BookCharacter } from '../../../../shared/characters'
import { placeName, type Place } from '../../../../shared/places'
import { MAX_YEAR, type TimelineEvent } from '../../../../shared/timeline'
import { CloseIcon, PlaceIcon } from '../../components/icons'
import type { SaveStatus } from '../../lib/useDraftSaver'
import { Avatar } from '../characters/Avatar'
import { LinkPicker } from './LinkPicker'
import { chapterLabel, type ChapterOption } from './timeline'
import styles from './TimelineScreen.module.css'

// O painel do evento escolhido (Timeline.dc.html, "Event"): título, ano, uma data mais
// precisa, os personagens, lugares e capítulos ligados e as notas, editados direto e
// salvos sozinhos (as ligações vão junto com o resto).

interface Props {
  event: TimelineEvent
  /** Todos os personagens do livro (para os nomes e o "+ Adicionar"), na ordem da lista. */
  characters: BookCharacter[]
  /** Todos os lugares do livro (para os nomes e o "+ Adicionar"), por nome. */
  places: Place[]
  /** Todos os capítulos do livro (para os números e o "+ Ligar"). */
  chapters: ChapterOption[]
  status: SaveStatus
  /** A palavra do ano do livro ('' = "Ano"), para o nome do campo. */
  yearWord: string
  /** Pôr o cursor no título ao abrir (evento que acabou de ser criado). */
  focusTitle: boolean
  onChange(next: TimelineEvent): void
  onOpenChapter(chapter: ChapterOption): void
  onClose(): void
  onTrash(): void
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'Salvo',
  saving: 'Salvando…',
  failed: 'Não foi possível salvar'
}

export function EventPanel(props: Props) {
  const { event, characters, places, chapters, status, yearWord, focusTitle, onChange, onOpenChapter, onClose, onTrash } = props
  const titleRef = useRef<HTMLInputElement>(null)
  const [picking, setPicking] = useState<'character' | 'place' | 'chapter' | null>(null)
  // Os ligados que a tela conhece (os outros continuam na lista e são salvos juntos).
  const linkedCharacters = event.characterIds
    .map((id) => characters.find((character) => character.id === id))
    .filter((character): character is BookCharacter => character !== undefined)
  const linkedPlaces = event.placeIds
    .map((id) => places.find((place) => place.id === id))
    .filter((place): place is Place => place !== undefined)
  const linkedChapters = event.chapterIds
    .map((id) => chapters.find((chapter) => chapter.id === id))
    .filter((chapter): chapter is ChapterOption => chapter !== undefined)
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
          <span>{yearWord.trim() || 'Ano'}</span>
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

      <div className={styles.field}>
        <span>Personagens</span>
        <div className={styles.chips}>
          {linkedCharacters.map((character) => (
            <span key={character.id} className={styles.chip}>
              <Avatar id={character.id} name={character.name} portrait={character.portrait} size="tiny" />
              {characterName(character)}
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={`Tirar ${characterName(character)} do evento`}
                onClick={() => onChange({ ...event, characterIds: event.characterIds.filter((id) => id !== character.id) })}
              >
                <CloseIcon size={9} />
              </button>
            </span>
          ))}
          <button type="button" className={styles.addChip} onClick={() => setPicking('character')}>
            + Adicionar
          </button>
        </div>
        {picking === 'character' && (
          <LinkPicker
            label="Adicionar personagem ao evento"
            emptyText={characters.length === 0 ? 'O livro ainda não tem personagens.' : 'Todos já estão no evento.'}
            options={characters
              .filter((character) => !event.characterIds.includes(character.id))
              .map((character) => ({
                id: character.id,
                label: characterName(character),
                avatar: { id: character.id, name: character.name, portrait: character.portrait }
              }))}
            onPick={(id) => {
              onChange({ ...event, characterIds: [...event.characterIds, id] })
              setPicking(null)
            }}
            onClose={() => setPicking(null)}
          />
        )}
      </div>

      <div className={styles.field}>
        <span>Lugares</span>
        <div className={styles.chips}>
          {linkedPlaces.map((place) => (
            <span key={place.id} className={styles.chip}>
              <span className={styles.chipIcon} aria-hidden="true">
                <PlaceIcon size={13} />
              </span>
              {placeName(place)}
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={`Tirar ${placeName(place)} do evento`}
                onClick={() => onChange({ ...event, placeIds: event.placeIds.filter((id) => id !== place.id) })}
              >
                <CloseIcon size={9} />
              </button>
            </span>
          ))}
          <button type="button" className={styles.addChip} onClick={() => setPicking('place')}>
            + Adicionar
          </button>
        </div>
        {picking === 'place' && (
          <LinkPicker
            label="Adicionar lugar ao evento"
            emptyText={places.length === 0 ? 'O livro ainda não tem lugares.' : 'Todos já estão no evento.'}
            options={places
              .filter((place) => !event.placeIds.includes(place.id))
              .map((place) => ({ id: place.id, label: placeName(place) }))}
            onPick={(id) => {
              onChange({ ...event, placeIds: [...event.placeIds, id] })
              setPicking(null)
            }}
            onClose={() => setPicking(null)}
          />
        )}
      </div>

      <div className={styles.field}>
        <span>Capítulos</span>
        <div className={styles.chips}>
          {linkedChapters.map((chapter) => (
            <span key={chapter.id} className={styles.chapterChip}>
              <button
                type="button"
                className={styles.chapterOpen}
                title={`Abrir o ${chapterLabel(chapter, true)}`}
                onClick={() => onOpenChapter(chapter)}
              >
                {chapterLabel(chapter)}
              </button>
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={`Desligar o ${chapterLabel(chapter)} do evento`}
                onClick={() => onChange({ ...event, chapterIds: event.chapterIds.filter((id) => id !== chapter.id) })}
              >
                <CloseIcon size={9} />
              </button>
            </span>
          ))}
          <button type="button" className={styles.addChip} onClick={() => setPicking('chapter')}>
            + Ligar
          </button>
        </div>
        {picking === 'chapter' && (
          <LinkPicker
            label="Ligar capítulo ao evento"
            emptyText={chapters.length === 0 ? 'O livro ainda não tem capítulos.' : 'Todos já estão ligados.'}
            options={chapters
              .filter((chapter) => !event.chapterIds.includes(chapter.id))
              .map((chapter) => ({ id: chapter.id, label: chapterLabel(chapter, true) }))}
            onPick={(id) => {
              onChange({ ...event, chapterIds: [...event.chapterIds, id] })
              setPicking(null)
            }}
            onClose={() => setPicking(null)}
          />
        )}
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
