import { MAX_PULL } from '../../../../shared/library-data'
import { pullLabel } from './labels'
import styles from './Pull.module.css'

// O pull (o quanto a ideia puxa você), de 1 a 3, em bolinhas: ●●○ = médio.

const LEVELS = Array.from({ length: MAX_PULL }, (_, index) => index + 1) // [1, 2, 3]

/** As bolinhas no papel, só para ver. */
export function PullDots({ pull }: { pull: number }) {
  return (
    <span className={styles.dots} role="img" aria-label={`Pull ${pullLabel(pull)}`}>
      {LEVELS.map((level) => (
        <span key={level} className={level <= pull ? styles.on : styles.off} />
      ))}
    </span>
  )
}

/** As bolinhas no formulário: clicar na 2ª deixa o pull em 2 (médio). */
export function PullPicker({
  pull,
  onChange,
  labelClassName
}: {
  pull: number
  onChange(pull: number): void
  /** Outro estilo para o rótulo "Pull". */
  labelClassName?: string
}) {
  return (
    <div className={styles.picker}>
      <span className={labelClassName ?? styles.label}>Pull</span>
      <div role="group" aria-label="Pull: o quanto a ideia puxa você" className={styles.choices}>
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            className={styles.choice}
            aria-label={`Pull ${pullLabel(level)}`}
            aria-pressed={level === pull}
            onClick={() => onChange(level)}
          >
            <span className={level <= pull ? styles.on : styles.off} />
          </button>
        ))}
      </div>
      <span className={styles.word}>{pullLabel(pull)}</span>
    </div>
  )
}
