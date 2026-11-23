import { useEffect, useRef, useState } from 'react'
import type { BookCharacter, CharacterField } from '../../../../shared/characters'
import { CloseIcon, PlusIcon } from '../../components/icons'
import { Avatar } from './Avatar'
import type { SaveStatus } from './useCharacterSaver'
import styles from './CharacterPage.module.css'

// A ficha de um personagem (Characters.dc.html): editada direto, sem botão de salvar.
// Cada mudança vai para onChange (a tela guarda e o salvamento automático grava).
// Sem as partes que vêm depois: relações e aparições (P2).

interface Props {
  character: BookCharacter
  status: SaveStatus
  /** Pôr o cursor no nome ao abrir (personagem que acabou de ser criado). */
  focusName: boolean
  onChange(next: BookCharacter): void
  onTrash(): void
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'Salvo',
  saving: 'Salvando…',
  failed: 'Não foi possível salvar'
}

export function CharacterPage({ character, status, focusName, onChange, onTrash }: Props) {
  const nameRef = useRef<HTMLInputElement>(null)
  const fieldsRef = useRef<HTMLDivElement>(null)
  // Depois de "Adicionar informação", o cursor vai para o nome da informação nova.
  const [focusField, setFocusField] = useState<number | null>(null)

  useEffect(() => {
    if (focusName) nameRef.current?.focus()
  }, [focusName])

  useEffect(() => {
    if (focusField === null) return
    fieldsRef.current?.querySelectorAll<HTMLInputElement>('[data-field-label]')[focusField]?.focus()
    setFocusField(null)
  }, [focusField])

  function set(changes: Partial<BookCharacter>) {
    onChange({ ...character, ...changes })
  }
  function setField(index: number, changes: Partial<CharacterField>) {
    set({ fields: character.fields.map((field, i) => (i === index ? { ...field, ...changes } : field)) })
  }

  return (
    <div className={styles.page}>
      <div className={styles.portrait}>
        <Avatar id={character.id} name={character.name} size="large" />
      </div>

      <article className={styles.sheet} aria-label="Ficha do personagem">
        <div className={styles.top}>
          <input
            className={styles.role}
            value={character.role}
            maxLength={300}
            placeholder="Papel (ex.: Protagonista)"
            aria-label="Papel"
            onChange={(event) => set({ role: event.target.value })}
          />
          <div role="group" aria-label="Grupo" className={styles.groupToggle}>
            <button type="button" aria-pressed={character.main} onClick={() => set({ main: true })}>
              Principal
            </button>
            <button type="button" aria-pressed={!character.main} onClick={() => set({ main: false })}>
              Secundário
            </button>
          </div>
          <span className={styles.status} data-status={status} role="status">
            {STATUS_TEXT[status]}
          </span>
        </div>

        <div className={styles.heading}>
          <input
            ref={nameRef}
            className={styles.name}
            value={character.name}
            maxLength={300}
            placeholder="Nome do personagem"
            aria-label="Nome"
            onChange={(event) => set({ name: event.target.value })}
          />
          <input
            className={styles.summary}
            value={character.summary}
            maxLength={300}
            placeholder="Uma linha sobre o personagem (ex.: apelidos)"
            aria-label="Linha sobre o personagem"
            onChange={(event) => set({ summary: event.target.value })}
          />
        </div>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Informações básicas</h2>
          <div ref={fieldsRef} className={styles.fields}>
            {character.fields.map((field, index) => (
              <div key={index} className={styles.field}>
                <div className={styles.fieldHead}>
                  <input
                    data-field-label
                    className={styles.fieldLabel}
                    value={field.label}
                    maxLength={300}
                    placeholder="Informação"
                    aria-label={`Nome da informação ${index + 1}`}
                    onChange={(event) => setField(index, { label: event.target.value })}
                  />
                  <button
                    type="button"
                    className={styles.removeField}
                    aria-label={`Tirar a informação “${field.label || index + 1}”`}
                    onClick={() => set({ fields: character.fields.filter((_, i) => i !== index) })}
                  >
                    <CloseIcon size={10} />
                  </button>
                </div>
                {/* Quebra a linha e cresce com o texto, para uma informação longa não ficar
                    cortada; mas é uma linha só (Enter não cria outra). */}
                <textarea
                  className={styles.fieldValue}
                  value={field.value}
                  rows={1}
                  maxLength={2000}
                  placeholder="—"
                  aria-label={field.label || `Informação ${index + 1}`}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.preventDefault()
                  }}
                  onChange={(event) => setField(index, { value: event.target.value.replace(/\s*\n\s*/g, ' ') })}
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            className={styles.addField}
            onClick={() => {
              set({ fields: [...character.fields, { label: '', value: '' }] })
              setFocusField(character.fields.length)
            }}
          >
            <PlusIcon size={12} />
            Adicionar informação
          </button>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Notas</h2>
          <textarea
            className={styles.notes}
            value={character.notes}
            placeholder="O que você quiser lembrar sobre este personagem."
            aria-label="Notas"
            onChange={(event) => set({ notes: event.target.value })}
          />
        </section>

        <div className={styles.footer}>
          <button type="button" className={styles.trash} onClick={onTrash}>
            Excluir personagem
          </button>
        </div>
      </article>
    </div>
  )
}
