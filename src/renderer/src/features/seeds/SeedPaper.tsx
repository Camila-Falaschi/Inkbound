import type { Seed } from '../../../../shared/library-data'
import { SIZE_LABELS } from './labels'
import { PullDots } from './Pull'
import styles from './SeedPaper.module.css'

// Um papel pregado no quadro (design: StorySeeds.dc.html): o alfinete em cima, o
// tamanho em maiúsculas e o pull em bolinhas; a ideia em Literata (com título, o
// título em negrito e a ideia embaixo, menor); os humores em etiquetas.
// Cada papel fica um pouco torto, sempre do mesmo jeito (ver tiltFor).
export function SeedPaper({ seed }: { seed: Seed }) {
  return (
    <article
      className={styles.paper}
      data-seed-id={seed.id}
      style={{ '--tilt': `${tiltFor(seed.id)}deg` } as React.CSSProperties}
    >
      <span className={styles.pin} aria-hidden="true" />
      <div className={styles.top}>
        <span className={styles.size}>{seed.size ? SIZE_LABELS[seed.size].toUpperCase() : ''}</span>
        <PullDots pull={seed.pull} />
      </div>
      {seed.title ? (
        <>
          <span className={styles.title}>{seed.title}</span>
          <p className={styles.premiseSmall}>{seed.premise}</p>
        </>
      ) : (
        <p className={styles.premise}>{seed.premise}</p>
      )}
      {seed.moods.length > 0 && (
        <div className={styles.moods}>
          {seed.moods.map((mood) => (
            <span key={mood} className={styles.mood}>
              {mood}
            </span>
          ))}
        </div>
      )}
    </article>
  )
}

/**
 * Inclinação do papel, de -1,6° a 1,6° (em passos de 0,2°), calculada a partir do id.
 * Assim cada seed tem sempre a mesma inclinação: o quadro não "mexe" a cada vez que abre.
 */
export function tiltFor(id: string): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 9973
  return ((hash % 17) - 8) / 5
}
