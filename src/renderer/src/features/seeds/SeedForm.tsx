import { useEffect, useId, useRef, useState } from 'react'
import {
  MAX_PREMISE_LENGTH,
  SEED_SIZES,
  type SeedFragment,
  type SeedInput,
  type SeedSize
} from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { CloseIcon } from '../../components/icons'
import { formatNumber } from '../../lib/format'
import { isSaveKey } from '../../lib/keyboard'
import { MoodField, withPendingMood } from '../library/MoodField'
import { FragmentPicker } from './FragmentPicker'
import { SIZE_LABELS } from './labels'
import { counterLevel, SEALS } from './notice'
import { PullPicker } from './Pull'
import styles from './SeedForm.module.css'

// Formulário de uma quest, num pergaminho com moldura dourada ao lado do quadro
// (design: StorySeeds.dc.html, "Pin a new quest"). Campos: a ideia (obrigatória, até
// 1.500 letras, com o contador), o título (opcional), o tamanho pela cor do selo (ou
// "Ainda não sei"), o pull nas bolinhas, os humores e os fragmentos anexados (com ×
// para desanexar e a busca para anexar).
// Enter salva (Shift+Enter quebra a linha da ideia); Esc, × ou Cancelar descarta.
// Clicar fora não fecha: nada se perde sem querer (como nos fragmentos).

/** Seed nova: sem tamanho ("ainda não sei"), pull médio, sem humores nem fragmentos. */
export const EMPTY_SEED: SeedInput = { title: '', premise: '', size: null, pull: 2, moods: [], fragmentIds: [] }

type SeedDraft = SeedInput & { moodText: string }

interface SeedFormProps {
  /** As duas linhas do alto: "UM AVISO NOVO" / "Pregar uma quest nova". */
  eyebrow: string
  heading: string
  initial: SeedInput
  /** Os fragmentos anexados no começo (os mesmos de initial.fragmentIds), com o texto. */
  attached: SeedFragment[]
  /** Texto do botão de salvar: "Pregar" (seed nova) ou "Salvar" (edição). */
  submitLabel: string
  /** Salva e devolve se deu certo. Se não deu, o formulário continua aberto, com o texto. */
  onSave(input: SeedInput): Promise<boolean>
  onCancel(): void
}

export function SeedForm({ eyebrow, heading, initial, attached, submitLabel, onSave, onCancel }: SeedFormProps) {
  const [draft, setDraft] = useState<SeedDraft>({ ...initial, moodText: '' })
  // Os fragmentos anexados, com o texto (para a lista). Os ids vão para a seed ao salvar.
  const [fragments, setFragments] = useState<SeedFragment[]>(attached)
  const [saving, setSaving] = useState(false)
  const premiseRef = useRef<HTMLTextAreaElement>(null)
  const ids = useId()
  const empty = draft.premise.trim() === ''
  // O campo não deixa passar de 1.500 letras; uma ideia antiga mais longa precisa encurtar.
  const level = counterLevel(draft.premise.length)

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
    if (saving || empty || level === 'over') return
    setSaving(true)
    const { moodText, ...input } = draft
    const saved = await onSave({
      ...input,
      moods: withPendingMood({ moods: input.moods, moodText }),
      fragmentIds: fragments.map((fragment) => fragment.id)
    })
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
    <aside className={styles.form} aria-labelledby={`${ids}-heading`} onKeyDown={cancelOnEscape}>
      <Flourish className={styles.cornerLeft} />
      <Flourish className={styles.cornerRight} />
      <header className={styles.header}>
        <span className={styles.eyebrow}>{eyebrow}</span>
        <h2 id={`${ids}-heading`} className={styles.heading}>
          {heading}
        </h2>
        <svg className={styles.divider} viewBox="0 0 150 12" aria-hidden="true">
          <path d="M4 6 L64 5.5 L64 6.5 Z M146 6 L86 5.5 L86 6.5 Z" className={styles.dividerLine} />
          <path d="M75 1 L80 6 L75 11 L70 6 Z" className={styles.dividerDiamond} />
        </svg>
      </header>
      <button type="button" className={styles.close} aria-label="Fechar sem salvar" onClick={onCancel}>
        <CloseIcon size={12} />
      </button>

      <div className={styles.field}>
        <label htmlFor={`${ids}-premise`} className={styles.label}>
          A ideia
        </label>
        <div className={styles.ideaBox}>
          <textarea
            id={`${ids}-premise`}
            ref={premiseRef}
            className={styles.premise}
            value={draft.premise}
            // Não deixa escrever além de 1.500 letras (um texto mais longo que já estava
            // ali não é cortado: o contador avisa e o botão de salvar espera encurtar).
            maxLength={MAX_PREMISE_LENGTH}
            placeholder="A ideia da história, em uma ou duas linhas…"
            aria-describedby={`${ids}-counter`}
            onChange={(event) => update({ premise: event.target.value })}
            onKeyDown={saveOnEnter}
          />
          <div id={`${ids}-counter`} className={styles.counter} data-level={level}>
            {level === 'over' && <span className={styles.overNote}>Encurte a ideia para salvar.</span>}
            <span className={styles.meter} aria-hidden="true">
              <span style={{ width: `${Math.min(100, (draft.premise.length / MAX_PREMISE_LENGTH) * 100)}%` }} />
            </span>
            <span className={styles.count}>
              {formatNumber(draft.premise.length)} / {formatNumber(MAX_PREMISE_LENGTH)} letras
            </span>
          </div>
        </div>
      </div>

      <div className={styles.field}>
        <label htmlFor={`${ids}-title`} className={styles.label}>
          Título <span className={styles.optional}>(opcional)</span>
        </label>
        <input
          id={`${ids}-title`}
          className={styles.title}
          value={draft.title}
          onChange={(event) => update({ title: event.target.value })}
          onKeyDown={saveOnEnter}
        />
      </div>

      <SizePicker size={draft.size} onChange={(size) => update({ size })} />
      <PullPicker pull={draft.pull} onChange={(pull) => update({ pull })} labelClassName={styles.label} />
      <MoodField draft={draft} onChange={update} onSave={() => void save()} labelClassName={styles.label} />
      <FragmentPicker
        attached={fragments}
        onChange={setFragments}
        onSave={() => void save()}
        labelClassName={styles.label}
      />
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button onClick={() => void save()} disabled={saving || empty || level === 'over'}>
          {saving ? 'Guardando…' : submitLabel}
        </Button>
      </div>
    </aside>
  )
}

/** O arabesco dourado dos cantos de cima do pergaminho. */
function Flourish({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 60 60" aria-hidden="true">
      <path d="M3 57 V18 C3 9 9 3 18 3 H57" className={styles.flourishLine} />
      <path d="M10 36 C10 19 19 10 36 10" className={styles.flourishLine} />
      <path d="M17 17 C25 15 31 20 27 27 C22 26 18 22 17 17 Z" className={styles.flourishLeaf} />
    </svg>
  )
}

/** Tamanho, pela cor do selo: "Ainda não sei" (sem selo) ou um dos quatro. */
function SizePicker({ size, onChange }: { size: SeedSize | null; onChange(size: SeedSize | null): void }) {
  const labelId = useId()
  const options: { value: SeedSize | null; label: string }[] = [
    ...SEED_SIZES.map((value) => ({ value, label: SIZE_LABELS[value] })),
    { value: null, label: 'Ainda não sei' }
  ]
  return (
    <div className={styles.field}>
      <span id={labelId} className={styles.label}>
        Tamanho · a cor do selo
      </span>
      <div role="group" aria-labelledby={labelId} className={styles.sizes}>
        {options.map((option) => (
          <button
            key={option.value ?? 'none'}
            type="button"
            className={styles.size}
            aria-pressed={option.value === size}
            onClick={() => onChange(option.value)}
          >
            <span
              className={option.value ? styles.sealDot : `${styles.sealDot} ${styles.noSeal}`}
              style={option.value ? { background: SEALS[option.value].seal } : undefined}
              aria-hidden="true"
            />
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
