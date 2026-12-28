import { useImperativeHandle, useRef, useState, type Ref } from 'react'
import { TAG_NAME_MAX, type Tag } from '../../../../shared/library-data'
import styles from './TagPicker.module.css'

// As tags de um fragmento, como botões, e "+ Nova tag" no fim (ajuste 42). Usado no campo do
// topo (FragmentCapture) e na edição (FragmentEditor). Nenhuma, uma ou várias.
//
// O nome digitado e ainda não confirmado com Enter não se perde: quem guarda o fragmento
// chama settle(), que cria a tag antes.

export interface TagPickerHandle {
  /** Cria a tag que estiver escrita no campo e devolve as escolhidas. null = não deu para criar. */
  settle(): Promise<number[] | null>
}

interface TagPickerProps {
  tags: Tag[]
  chosen: number[]
  onChange(tagIds: number[]): void
  /** Cria a tag (ou acha a que já existe). Devolve null se não deu (o aviso já apareceu). */
  onCreate(name: string): Promise<Tag | null>
  /** Depois do Enter: o cursor volta para o texto. */
  onDone(): void
  ref?: Ref<TagPickerHandle>
}

export function TagPicker({ tags, chosen, onChange, onCreate, onDone, ref }: TagPickerProps) {
  // null = o campo da tag nova está fechado.
  const [name, setName] = useState<string | null>(null)
  const creating = useRef(false)

  async function settle(): Promise<number[] | null> {
    const wanted = name?.trim() ?? ''
    if (wanted === '') {
      setName(null)
      return chosen
    }
    if (creating.current) return null
    creating.current = true
    const tag = await onCreate(wanted)
    creating.current = false
    if (!tag) return null
    setName(null)
    const next = chosen.includes(tag.id) ? chosen : [...chosen, tag.id]
    onChange(next)
    return next
  }

  useImperativeHandle(ref, () => ({ settle }))

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey) {
      event.preventDefault()
      event.stopPropagation()
      void settle().then((done) => done && onDone())
    } else if (event.key === 'Escape') {
      // Fecha só este campo, e não o formulário em volta.
      event.preventDefault()
      event.stopPropagation()
      setName(null)
      onDone()
    }
  }

  return (
    <div role="group" aria-label="Tags" className={styles.tags}>
      <span className={styles.label} aria-hidden="true">
        Guardar em
      </span>
      {tags.map((tag) => (
        <button
          key={tag.id}
          type="button"
          className={styles.tag}
          aria-pressed={chosen.includes(tag.id)}
          onClick={() => onChange(chosen.includes(tag.id) ? chosen.filter((id) => id !== tag.id) : [...chosen, tag.id])}
        >
          {tag.name}
        </button>
      ))}
      {name === null ? (
        <button type="button" className={`${styles.tag} ${styles.add}`} onClick={() => setName('')}>
          + Nova tag
        </button>
      ) : (
        <input
          autoFocus
          className={styles.name}
          value={name}
          maxLength={TAG_NAME_MAX}
          placeholder="Nome da tag"
          aria-label="Nome da tag nova"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => {
            if (name.trim() === '') setName(null)
          }}
        />
      )}
    </div>
  )
}
