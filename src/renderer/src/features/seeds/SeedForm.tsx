import { useEffect, useRef, useState } from 'react'
import { SEED_SIZES, type SeedFragment, type SeedInput, type SeedSize } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { isSaveKey } from '../../lib/keyboard'
import { fragmentLine } from '../commonplace/fragmentLine'
import { MoodField, withPendingMood } from '../library/MoodField'
import { SIZE_LABELS } from './labels'
import { PullPicker } from './Pull'
import styles from './SeedForm.module.css'

// Formulário de uma seed, num papel reto pregado no próprio quadro (o design não
// mostra o formulário). Campos: a ideia (obrigatória), o título (opcional), o
// tamanho (ou "Ainda não sei"), o pull nas bolinhas e os humores. Os fragmentos
// anexados aparecem embaixo (anexar e desanexar por aqui chega no S2b).
// Enter salva (Shift+Enter quebra a linha da ideia); Esc ou Cancelar descarta.
// Clicar fora não fecha: nada se perde sem querer (como nos fragmentos).

/** Seed nova: sem tamanho ("ainda não sei"), pull médio, sem humores nem fragmentos. */
export const EMPTY_SEED: SeedInput = { title: '', premise: '', size: null, pull: 2, moods: [], fragmentIds: [] }

type SeedDraft = SeedInput & { moodText: string }

interface SeedFormProps {
  initial: SeedInput
  /** Os fragmentos anexados (os mesmos de initial.fragmentIds), para mostrar o texto. */
  attached: SeedFragment[]
  /** Texto do botão de salvar: "Pregar" (seed nova) ou "Salvar" (edição). */
  submitLabel: string
  /** Salva e devolve se deu certo. Se não deu, o formulário continua aberto, com o texto. */
  onSave(input: SeedInput): Promise<boolean>
  onCancel(): void
}

export function SeedForm({ initial, attached, submitLabel, onSave, onCancel }: SeedFormProps) {
  const [draft, setDraft] = useState<SeedDraft>({ ...initial, moodText: '' })
  const [saving, setSaving] = useState(false)
  const premiseRef = useRef<HTMLTextAreaElement>(null)
  const empty = draft.premise.trim() === ''

  // Ao abrir, o cursor vai para o fim da ideia (e o navegador rola até o formulário).
  useEffect(() => {
    const field = premiseRef.current
    if (!field) return
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
  }, [])

  function update(changes: Partial<SeedDraft>) {
    setDraft((previous) => ({ ...previous, ...changes }))
  }

  async function save() {
    if (saving || empty) return
    setSaving(true)
    const { moodText, ...input } = draft
    const saved = await onSave({ ...input, moods: withPendingMood({ moods: input.moods, moodText }) })
    if (!saved) setSaving(false) // deu certo: quem chamou fecha o formulário
  }

  // Só nos campos de texto: num botão com foco, o Enter aperta o botão.
  function saveOnEnter(event: React.KeyboardEvent) {
    if (!isSaveKey(event)) return
    event.preventDefault()
    void save()
  }

  function cancelOnEscape(event: React.KeyboardEvent) {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    onCancel()
  }

  return (
    <div className={styles.form} onKeyDown={cancelOnEscape}>
      <span className={styles.pin} aria-hidden="true" />
      <textarea
        ref={premiseRef}
        className={styles.premise}
        value={draft.premise}
        placeholder="A ideia da história, em uma ou duas linhas…"
        aria-label="Ideia da seed"
        onChange={(event) => update({ premise: event.target.value })}
        onKeyDown={saveOnEnter}
      />
      <input
        className={styles.title}
        value={draft.title}
        placeholder="Título (opcional)"
        aria-label="Título da seed"
        onChange={(event) => update({ title: event.target.value })}
        onKeyDown={saveOnEnter}
      />
      <SizePicker size={draft.size} onChange={(size) => update({ size })} />
      <PullPicker pull={draft.pull} onChange={(pull) => update({ pull })} />
      <MoodField draft={draft} onChange={update} onSave={() => void save()} />
      {attached.length > 0 && (
        <div className={styles.attached}>
          <span className={styles.attachedLabel}>Fragmentos anexados</span>
          <ul className={styles.attachedList}>
            {attached.map((fragment) => (
              <li key={fragment.id}>{fragmentLine(fragment)}</li>
            ))}
          </ul>
        </div>
      )}
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button onClick={() => void save()} disabled={saving || empty}>
          {saving ? 'Guardando…' : submitLabel}
        </Button>
      </div>
    </div>
  )
}

/** Tamanho: "Ainda não sei" (vazio) ou um dos quatro. */
function SizePicker({ size, onChange }: { size: SeedSize | null; onChange(size: SeedSize | null): void }) {
  const options: { value: SeedSize | null; label: string }[] = [
    { value: null, label: 'Ainda não sei' },
    ...SEED_SIZES.map((value) => ({ value, label: SIZE_LABELS[value] }))
  ]
  return (
    <div role="group" aria-label="Tamanho da história" className={styles.sizes}>
      {options.map((option) => (
        <button
          key={option.value ?? 'none'}
          type="button"
          className={styles.size}
          aria-pressed={option.value === size}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
