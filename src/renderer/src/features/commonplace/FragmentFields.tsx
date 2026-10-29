import { FRAGMENT_KINDS, type FragmentInput, type FragmentKind } from '../../../../shared/library-data'
import { withPendingMood } from '../library/MoodField'
import { KIND_LABELS } from './kinds'
import styles from './FragmentFields.module.css'

// Peças comuns ao campo do topo (FragmentCapture) e à edição no cartão (FragmentEditor):
// a escolha do tipo e o campo extra (Fonte na citação, Significado na palavra).
// Assim os dois formulários funcionam do mesmo jeito. (Os humores ficam em
// library/MoodField, porque as seeds usam o mesmo campo.)

/**
 * O que está no formulário: os dados do fragmento e, em moodText, o humor que
 * está sendo digitado e ainda não virou etiqueta.
 */
export type FragmentDraft = FragmentInput & { moodText: string }

/** O que vai para o processo principal. O humor que ficou digitado entra junto (não se perde). */
export function draftToInput({ moodText, ...input }: FragmentDraft): FragmentInput {
  return { ...input, moods: withPendingMood({ moods: input.moods, moodText }) }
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
