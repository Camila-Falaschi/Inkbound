import type { Seed, SeedStory } from '../../../../shared/library-data'
import { formatSince } from '../../lib/format'
import { useNavigation } from '../../navigation/NavigationProvider'
import { fragmentLine } from '../commonplace/fragmentLine'
import { pullLabel, SIZE_LABELS } from './labels'
import { PullDots } from './Pull'
import { tiltFor } from './SeedPaper'
import styles from './SeedPanel.module.css'

// A seed ao lado do conto (design: SeedTaken.dc.html, coluna da esquerda): quando a
// quest foi aceita, a ideia num papelzinho (com a mesma inclinação do papel no
// quadro), o tamanho, o pull e os fragmentos anexados. Só para consultar: para mudar
// a seed, "Editar" no quadro. O espaço de baixo fica para o "Promover a livro" (S5).

export function SeedPanel({ seed, story }: { seed: Seed; story: SeedStory }) {
  const { navigate } = useNavigation()

  return (
    <aside className={styles.panel} aria-label="A seed">
      {/* Ao sair daqui, o texto e o título pendentes do conto são salvos. */}
      <button type="button" className={styles.back} onClick={() => navigate({ name: 'seeds' })}>
        ← Story Seeds
      </button>

      <div className={styles.idea}>
        <span className={styles.taken}>Quest aceita {formatSince(story.takenAt)}</span>
        <div className={styles.paper} style={{ '--tilt': `${tiltFor(seed.id)}deg` } as React.CSSProperties}>
          {seed.title && <span className={styles.title}>{seed.title}</span>}
          <p className={seed.title ? styles.premiseSmall : styles.premise}>{seed.premise}</p>
        </div>
      </div>

      <dl className={styles.facts}>
        <div>
          <dt>Tamanho</dt>
          <dd>{seed.size ? SIZE_LABELS[seed.size] : 'Ainda não sei'}</dd>
        </div>
        <div>
          <dt>Pull</dt>
          <dd className={styles.pull} title={`Pull ${pullLabel(seed.pull)}`}>
            <PullDots pull={seed.pull} />
          </dd>
        </div>
      </dl>

      {seed.fragments.length > 0 && (
        <section className={styles.fragments} aria-labelledby="seed-fragments">
          <h2 id="seed-fragments" className={styles.heading}>
            Fragmentos desta seed
          </h2>
          <ul>
            {seed.fragments.map((fragment) => (
              <li key={fragment.id} className={styles.fragment}>
                {fragmentLine(fragment)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  )
}
