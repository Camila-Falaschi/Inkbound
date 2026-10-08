import { useId } from 'react'
import {
  cleanMoodList,
  FRAGMENT_KINDS,
  MAX_MOOD_LENGTH,
  type FragmentInput,
  type FragmentKind
} from '../../../../shared/library-data'
import { CloseIcon } from '../../components/icons'
import { useLibraryData } from '../library/LibraryDataProvider'
import { KIND_LABELS } from './kinds'
import styles from './FragmentFields.module.css'

// Peças comuns ao campo do topo (FragmentCapture) e à edição no cartão (FragmentEditor):
// a escolha do tipo, o campo extra (Fonte na citação, Significado na palavra), os
// humores e o Enter que salva. Assim os dois formulários funcionam do mesmo jeito.

/**
 * O que está no formulário: os dados do fragmento e, em moodText, o humor que
 * está sendo digitado e ainda não virou etiqueta.
 */
export type FragmentDraft = FragmentInput & { moodText: string }

/** O que vai para o processo principal. O humor que ficou digitado entra junto (não se perde). */
export function draftToInput({ moodText, ...input }: FragmentDraft): FragmentInput {
  return { ...input, moods: cleanMoodList([...input.moods, ...moodText.split(',')]) }
}

/** Texto de exemplo do campo principal, de acordo com o tipo. */
export const PLACEHOLDERS: Record<FragmentKind, string> = {
  phrase: 'Escreva alguma coisa…',
  quote: 'Escreva a citação…',
  word: 'Escreva a palavra…',
  music: 'Descreva a música…'
}

/** Formulário vazio: Frase, sem texto e sem humores. */
export const EMPTY_DRAFT: FragmentDraft = { kind: 'phrase', text: '', source: '', meaning: '', moods: [], moodText: '' }

/**
 * Enter salva; com Shift, o navegador quebra a linha como sempre.
 * isComposing: o Enter que confirma um caractere composto não salva.
 */
export function isSaveKey(event: React.KeyboardEvent): boolean {
  return event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing
}

/** Os quatro tipos, como botões: Frase · Citação · Palavra · Música. */
export function KindPicker({ kind, onChange }: { kind: FragmentKind; onChange(kind: FragmentKind): void }) {
  return (
    <div role="group" aria-label="Tipo do fragmento" className={styles.kinds}>
      {FRAGMENT_KINDS.map((option) => (
        <button
          key={option}
          type="button"
          className={styles.kind}
          aria-pressed={option === kind}
          onClick={() => onChange(option)}
        >
          {KIND_LABELS[option]}
        </button>
      ))}
    </div>
  )
}

interface ExtraFieldProps {
  draft: FragmentInput
  onChange(changes: Partial<FragmentInput>): void
  onKeyDown(event: React.KeyboardEvent): void
}

/** Fonte (na citação) ou Significado (na palavra). Nos outros tipos, não aparece. */
export function ExtraField({ draft, onChange, onKeyDown }: ExtraFieldProps) {
  if (draft.kind === 'quote') {
    return (
      <input
        className={styles.extra}
        value={draft.source}
        placeholder="Fonte: quem disse ou escreveu"
        aria-label="Fonte"
        onChange={(event) => onChange({ source: event.target.value })}
        onKeyDown={onKeyDown}
      />
    )
  }
  if (draft.kind === 'word') {
    return (
      <input
        className={styles.extra}
        value={draft.meaning}
        placeholder="Significado"
        aria-label="Significado"
        onChange={(event) => onChange({ meaning: event.target.value })}
        onKeyDown={onKeyDown}
      />
    )
  }
  return null
}

interface MoodFieldProps {
  draft: FragmentDraft
  onChange(changes: Partial<FragmentDraft>): void
  /** Enter com o campo de humor vazio: salva o fragmento, como no resto do formulário. */
  onSave(): void
}

/**
 * Humores (design: QuickCapture.dc.html): etiquetas com × e um campo "adicionar…".
 * Enter ou vírgula transforma o texto em etiqueta. O campo sugere os humores que já
 * existem (datalist: a lista nativa do navegador); escolher uma sugestão já vira etiqueta.
 */
export function MoodField({ draft, onChange, onSave }: MoodFieldProps) {
  const { state } = useLibraryData()
  const listId = useId()
  const suggestions =
    state.status === 'ok'
      ? state.counts.moods.map((mood) => mood.name).filter((name) => !draft.moods.includes(name))
      : []

  // Junta à lista o que foi digitado (pode ter vírgulas) e limpa o campo.
  function addMoods(text: string, rest = '') {
    onChange({ moods: cleanMoodList([...draft.moods, ...text.split(',')]), moodText: rest })
  }

  function changeText(event: React.ChangeEvent<HTMLInputElement>) {
    const value = event.target.value
    // Uma sugestão escolhida na lista chega como "insertReplacementText": vira etiqueta.
    const native = event.nativeEvent as Partial<InputEvent>
    if (native.inputType === 'insertReplacementText') return addMoods(value)
    // Vírgula separa: o que está antes da última vírgula vira etiqueta; o resto continua no campo.
    const comma = value.lastIndexOf(',')
    if (comma >= 0) return addMoods(value.slice(0, comma), value.slice(comma + 1))
    onChange({ moodText: value })
  }

  function addOrSave(event: React.KeyboardEvent) {
    if (!isSaveKey(event)) return
    event.preventDefault()
    if (draft.moodText.trim() !== '') addMoods(draft.moodText)
    else onSave()
  }

  return (
    <div className={styles.moods}>
      <span className={styles.moodsLabel}>Humores</span>
      {draft.moods.map((name) => (
        <span key={name} className={styles.mood}>
          {name}
          <button
            type="button"
            className={styles.moodRemove}
            aria-label={`Tirar o humor ${name}`}
            onClick={() => onChange({ moods: draft.moods.filter((mood) => mood !== name) })}
          >
            <CloseIcon />
          </button>
        </span>
      ))}
      <input
        className={styles.moodInput}
        list={listId}
        value={draft.moodText}
        placeholder="adicionar…"
        aria-label="Adicionar humor"
        maxLength={MAX_MOOD_LENGTH}
        onChange={changeText}
        onKeyDown={addOrSave}
      />
      <datalist id={listId}>
        {suggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </div>
  )
}
