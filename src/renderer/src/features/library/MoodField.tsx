import { useId } from 'react'
import { cleanMoodList, MAX_MOOD_LENGTH } from '../../../../shared/library-data'
import { CloseIcon } from '../../components/icons'
import { isSaveKey } from '../../lib/keyboard'
import { useLibraryData } from './LibraryDataProvider'
import styles from './MoodField.module.css'

// Campo de humores, usado nos fragmentos do Commonplace e no Stories Board (a lista de
// humores é a mesma). Fica aqui, na biblioteca, porque é das duas seções.

/** O que o campo precisa do formulário: os humores e o texto que ainda não virou etiqueta. */
export interface MoodDraft {
  moods: string[]
  /** O humor que está sendo digitado e ainda não virou etiqueta. */
  moodText: string
}

/** A lista final de humores: o que ficou digitado entra junto (não se perde ao salvar). */
export function withPendingMood({ moods, moodText }: MoodDraft): string[] {
  return cleanMoodList([...moods, ...moodText.split(',')])
}

interface MoodFieldProps {
  draft: MoodDraft
  onChange(changes: Partial<MoodDraft>): void
  /** Enter com o campo de humor vazio: salva, como no resto do formulário. */
  onSave(): void
  /** Outro estilo para o rótulo "Humores" (o pergaminho das quests usa o seu). */
  labelClassName?: string
}

/**
 * Humores (design: QuickCapture.dc.html): etiquetas com × e um campo "adicionar…".
 * Enter ou vírgula transforma o texto em etiqueta. O campo sugere os humores que já
 * existem (datalist: a lista nativa do navegador); escolher uma sugestão já vira etiqueta.
 */
export function MoodField({ draft, onChange, onSave, labelClassName }: MoodFieldProps) {
  const { state } = useLibraryData()
  const listId = useId()
  const suggestions =
    state.status === 'ok' ? state.counts.moodSuggestions.filter((name) => !draft.moods.includes(name)) : []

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
      <span className={labelClassName ?? styles.moodsLabel}>Humores</span>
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
