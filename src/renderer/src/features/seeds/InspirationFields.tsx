import { useId, useRef, useState } from 'react'
import { inspirationList } from '../../../../shared/labels'
import { CloseIcon, PlusIcon } from '../../components/icons'
import form from './SeedForm.module.css'
import styles from './InspirationFields.module.css'

// As inspirações de uma quest (ajuste 28): um campo para cada uma (a música que tocava, a
// cena, o link do vídeo), quantas ela quiser. O campo cresce com o texto, para um link
// comprido aparecer inteiro. Enter (ou colar várias linhas) abre outro campo;
// Ctrl+Enter salva a quest, como nos outros campos (ver SeedForm).
//
// Na quest, elas ficam num texto só, uma por linha (ver inspirationList).

interface InspirationFieldsProps {
  value: string
  onChange(value: string): void
}

interface Entry {
  key: number
  text: string
}

export function InspirationFields({ value, onChange }: InspirationFieldsProps) {
  const labelId = useId()
  const nextKey = useRef(0)
  const newEntry = (text: string): Entry => ({ key: nextKey.current++, text })
  // Os campos na tela, com os vazios; a quest só guarda os preenchidos (ao salvar).
  const [entries, setEntries] = useState<Entry[]>(() => {
    const saved = inspirationList(value)
    return (saved.length > 0 ? saved : ['']).map(newEntry)
  })
  const fields = useRef(new Map<number, HTMLTextAreaElement>())
  /** O campo que recebe o cursor assim que aparecer, e em que lugar do texto. */
  const focusNext = useRef<{ key: number; caret: number } | null>(null)

  function change(next: Entry[]) {
    setEntries(next)
    onChange(next.map((entry) => entry.text).join('\n'))
  }

  function write(index: number, { value: text, selectionStart }: HTMLTextAreaElement) {
    const [first = '', ...others] = text.split(/\r?\n/)
    const added = others.map(newEntry)
    const last = added.at(-1)
    // O cursor continua onde estava: na última linha que entrou.
    focusNext.current = last ? { key: last.key, caret: selectionStart - (text.lastIndexOf('\n') + 1) } : null
    change(entries.flatMap((entry, i) => (i === index ? [{ ...entry, text: first }, ...added] : [entry])))
  }

  function add() {
    // Já há um campo vazio esperando: o cursor vai para ele.
    const empty = entries.find((entry) => entry.text.trim() === '')
    if (empty) {
      fields.current.get(empty.key)?.focus()
      return
    }
    const entry = newEntry('')
    focusNext.current = { key: entry.key, caret: 0 }
    change([...entries, entry])
  }

  function remove(index: number) {
    const neighbor = entries[index + 1] ?? entries[index - 1]
    if (neighbor) fields.current.get(neighbor.key)?.focus()
    change(entries.filter((_, i) => i !== index))
  }

  return (
    <div role="group" aria-labelledby={labelId} className={form.field}>
      <span id={labelId} className={form.label}>
        Inspiração <span className={form.optional}>(opcional)</span>
      </span>
      {entries.map((entry, index) => (
        <div key={entry.key} className={styles.row}>
          <textarea
            ref={(field) => {
              if (!field) return
              fields.current.set(entry.key, field)
              if (focusNext.current?.key === entry.key) {
                const { caret } = focusNext.current
                focusNext.current = null
                field.focus()
                field.setSelectionRange(caret, caret)
              }
              return () => void fields.current.delete(entry.key)
            }}
            rows={1}
            className={styles.text}
            aria-label={entries.length > 1 ? `Inspiração ${index + 1}` : 'Inspiração'}
            value={entry.text}
            placeholder={index === 0 ? 'A música que tocava, a cena que você viu…' : 'Outra música, cena ou link…'}
            onChange={(event) => write(index, event.target)}
            onKeyDown={(event) => {
              // Num campo ainda vazio, o Enter não abre outro vazio.
              if (event.key === 'Enter' && !event.ctrlKey && entry.text.trim() === '') event.preventDefault()
            }}
          />
          {entries.length > 1 && (
            <button
              type="button"
              className={styles.remove}
              aria-label={`Tirar a inspiração ${index + 1}`}
              title="Tirar"
              onClick={() => remove(index)}
            >
              <CloseIcon size={10} />
            </button>
          )}
        </div>
      ))}
      <button type="button" className={styles.add} onClick={add}>
        <PlusIcon size={12} />
        Mais uma inspiração
      </button>
    </div>
  )
}
