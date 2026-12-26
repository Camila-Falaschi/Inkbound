import { SEPARATOR_FIELD } from '../../lib/em-dash'
import { useEffect, useId, useRef, useState } from 'react'
import { SEED_SIZES, type SeedFragment, type SeedInput, type SeedSize } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { CloseIcon } from '../../components/icons'
import { isCtrlSaveKey } from '../../lib/keyboard'
import { GrammarFieldBar, GrammarFieldBox, useFieldGrammar } from '../grammar/useFieldGrammar'
import { FragmentPicker } from './FragmentPicker'
import { InspirationFields } from './InspirationFields'
import { SIZE_LABELS } from './labels'
import { SEALS } from './notice'
import styles from './SeedForm.module.css'

// Formulário de uma quest, num pergaminho com moldura dourada: ao lado do quadro, para
// pregar uma quest nova, e na tela da quest, para editar (desde o ajuste 3)
// (design: StorySeeds.dc.html, "Pin a new quest"). Campos: a ideia (obrigatória, do
// tamanho que for: sem limite nem contador desde 2026-12-12), o título (opcional), a
// inspiração (opcional, desde 2026-12-17: o que deu a ideia, como a música que tocava;
// quantas ela quiser desde o ajuste 28, ver InspirationFields), o tamanho pela cor do selo (ou "Ainda não sei") e os fragmentos anexados (com × para
// desanexar e a busca para anexar). O pull e os humores saíram no ajuste 4 (2026-12-14).
// Ctrl+Enter salva, em qualquer campo; o Enter sozinho só quebra a linha da ideia (ajuste
// 33: antes ele salvava, e a quest ia para o quadro pela metade). Esc, × ou Cancelar descarta.
// Clicar fora não fecha: nada se perde sem querer (como nos fragmentos).
// A ideia tem o corretor (ajuste 25), com a barra dele embaixo do campo.

/** Seed nova: sem tamanho ("ainda não sei"), sem inspiração e sem fragmentos. */
export const EMPTY_SEED: SeedInput = { title: '', premise: '', inspiration: '', size: null, fragmentIds: [] }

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
  const [draft, setDraft] = useState<SeedInput>(initial)
  // Os fragmentos anexados, com o texto (para a lista). Os ids vão para a seed ao salvar.
  const [fragments, setFragments] = useState<SeedFragment[]>(attached)
  const [saving, setSaving] = useState(false)
  const premiseRef = useRef<HTMLTextAreaElement>(null)
  const ids = useId()
  const empty = draft.premise.trim() === ''
  const grammar = useFieldGrammar({ field: premiseRef, text: draft.premise })

  // Ao abrir, o cursor vai para o fim da ideia (e o navegador rola até o formulário).
  useEffect(() => {
    const field = premiseRef.current
    if (!field) return
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
  }, [])

  function update(changes: Partial<SeedInput>) {
    setDraft((previous) => ({ ...previous, ...changes }))
  }

  async function save() {
    if (saving || empty) return
    setSaving(true)
    const saved = await onSave({ ...draft, fragmentIds: fragments.map((fragment) => fragment.id) })
    if (!saved) setSaving(false) // deu certo: quem chamou fecha o formulário
  }

  // Vale no formulário todo: Ctrl+Enter salva, Esc descarta.
  function onFormKey(event: React.KeyboardEvent) {
    if (isCtrlSaveKey(event)) {
      event.preventDefault()
      void save()
      return
    }
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    onCancel()
  }

  return (
    <aside className={styles.form} aria-labelledby={`${ids}-heading`} onKeyDown={onFormKey}>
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
        <GrammarFieldBox grammar={grammar} className={styles.ideaBox}>
          <textarea
            id={`${ids}-premise`}
            ref={premiseRef}
            {...SEPARATOR_FIELD}
            className={styles.premise}
            value={draft.premise}
            placeholder="A ideia da história, em uma ou duas linhas…"
            onChange={(event) => update({ premise: event.target.value })}
          />
        </GrammarFieldBox>
        <GrammarFieldBar grammar={grammar} />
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
        />
      </div>

      <InspirationFields
        value={draft.inspiration}
        onChange={(inspiration) => update({ inspiration })}
      />

      <SizePicker size={draft.size} onChange={(size) => update({ size })} />
      <FragmentPicker
        attached={fragments}
        onChange={setFragments}
        labelClassName={styles.label}
      />
      <div className={styles.actions}>
        <span className={styles.hint}>Ctrl+Enter salva</span>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button onClick={() => void save()} disabled={saving || empty}>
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
