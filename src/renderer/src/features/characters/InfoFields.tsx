import { useEffect, useRef, useState } from 'react'
import type { CharacterField } from '../../../../shared/characters'
import { CloseIcon, PlusIcon } from '../../components/icons'
import styles from './CharacterPage.module.css'

// As informações livres de uma ficha ("Idade: 24", "Clima: frio"): o nome e o valor de
// cada uma, um "×" para tirar e "Adicionar informação". Usado pela ficha do personagem
// e pela do lugar. Cada mudança manda a lista inteira para onChange.

interface Props {
  fields: CharacterField[]
  onChange(fields: CharacterField[]): void
}

export function InfoFields({ fields, onChange }: Props) {
  const fieldsRef = useRef<HTMLDivElement>(null)
  // Depois de "Adicionar informação", o cursor vai para o nome da informação nova.
  const [focusField, setFocusField] = useState<number | null>(null)

  useEffect(() => {
    if (focusField === null) return
    fieldsRef.current?.querySelectorAll<HTMLInputElement>('[data-field-label]')[focusField]?.focus()
    setFocusField(null)
  }, [focusField])

  function setField(index: number, changes: Partial<CharacterField>) {
    onChange(fields.map((field, i) => (i === index ? { ...field, ...changes } : field)))
  }

  return (
    <>
      <div ref={fieldsRef} className={styles.fields}>
        {fields.map((field, index) => (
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
                onClick={() => onChange(fields.filter((_, i) => i !== index))}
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
          onChange([...fields, { label: '', value: '' }])
          setFocusField(fields.length)
        }}
      >
        <PlusIcon size={12} />
        Adicionar informação
      </button>
    </>
  )
}
