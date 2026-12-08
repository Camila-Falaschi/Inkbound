import { MAX_PREMISE_LENGTH, type Seed } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { SparkleIcon, TrashIcon } from '../../components/icons'
import { formatNumber, formatSince, plural } from '../../lib/format'
import { fragmentLine } from '../commonplace/fragmentLine'
import { pullLabel, questNumberLabel, SIZE_LABELS } from './labels'
import { PullDots } from './Pull'
import styles from './SeedNotebook.module.css'

// O caderno ao lado do quadro (design: QuestBoard.dc.html, "a notebook page"): uma
// folha quadriculada presa com um clipe, com tudo da quest escolhida: a faixa dourada
// com o número e o tamanho, a ideia inteira (com o contador de letras), o pull, os
// humores e os fragmentos anexados. Embaixo, o carimbo ("pronta" ou "aceita") e
// "Pegue essa quest" (ou "Continuar o conto"); depois, Editar e Excluir.

interface SeedNotebookProps {
  seed: Seed
  /** "Pegue essa quest" / "Continuar o conto": abre o conto. */
  onTakeQuest(): void
  onEdit(): void
  onTrash(): void
}

export function SeedNotebook({ seed, onTakeQuest, onEdit, onTrash }: SeedNotebookProps) {
  const number = questNumberLabel(seed.number)

  return (
    <aside className={styles.notebook} aria-label={`Quest ${number}`}>
      <svg className={styles.clip} viewBox="0 0 22 56" aria-hidden="true">
        <path d="M7 44 V12 a5 5 0 0 1 10 0 V46 a8 8 0 0 1 -16 0 V18" />
      </svg>

      <h2 className={styles.banner}>
        <span className={styles.number}>{number}</span>
        {seed.size && <span className={styles.size}>{SIZE_LABELS[seed.size].toUpperCase()}</span>}
      </h2>

      {seed.title && <p className={styles.title}>{seed.title}</p>}
      <p className={styles.premise}>{seed.premise}</p>
      <span className={styles.count}>
        {formatNumber(seed.premise.length)} / {formatNumber(MAX_PREMISE_LENGTH)}
      </span>

      <div className={styles.facts}>
        <section className={styles.fact} aria-label="Pull">
          <span className={styles.label} aria-hidden="true">
            Pull
          </span>
          <span className={styles.pull}>
            <PullDots pull={seed.pull} />
            {pullLabel(seed.pull)}
          </span>
        </section>
        {seed.moods.length > 0 && (
          <section className={styles.fact} aria-label="Humores">
            <span className={styles.label} aria-hidden="true">
              Humores
            </span>
            <span className={styles.moods}>
              {seed.moods.map((mood) => (
                <span key={mood} className={styles.mood}>
                  {mood}
                </span>
              ))}
            </span>
          </section>
        )}
      </div>

      {seed.fragments.length > 0 && (
        <section className={styles.fragments} aria-label="Fragmentos desta quest">
          <span className={styles.label} aria-hidden="true">
            Fragmentos
          </span>
          <ul>
            {seed.fragments.map((fragment) => (
              <li key={fragment.id} className={styles.fragment}>
                {fragmentLine(fragment)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {seed.story && (
        <p className={styles.story}>
          Aceita {formatSince(seed.story.takenAt)}
          {seed.story.wordCount > 0 &&
            ` · ${formatNumber(seed.story.wordCount)} ${plural(seed.story.wordCount, 'palavra', 'palavras')}`}
        </p>
      )}

      <div className={styles.footer}>
        <Stamp taken={seed.story !== null} />
        <Button onClick={onTakeQuest}>
          <span className={styles.take}>
            <SparkleIcon size={13} />
            {seed.story ? 'Continuar o conto' : 'Pegue essa quest'}
          </span>
        </Button>
      </div>

      <div className={styles.secondary}>
        <button type="button" className={styles.textButton} onClick={onEdit}>
          Editar
        </button>
        <button type="button" className={styles.textButton} onClick={onTrash}>
          <TrashIcon size={13} />
          Excluir
        </button>
      </div>
    </aside>
  )
}

/** O carimbo redondo, torto: "QUEST pronta" (no quadro) ou "QUEST aceita" (conto começado). */
function Stamp({ taken }: { taken: boolean }) {
  const word = taken ? 'aceita' : 'pronta'
  return (
    <svg className={styles.stamp} viewBox="0 0 76 76" role="img" aria-label={`Quest ${word}`}>
      <g transform="rotate(-14 38 38)">
        <circle cx="38" cy="38" r="32" className={styles.stampLine} strokeWidth="2" />
        <circle cx="38" cy="38" r="26" className={styles.stampLine} strokeWidth="1" />
        <text x="38" y="35" textAnchor="middle" className={styles.stampTop}>
          QUEST
        </text>
        <text x="38" y="49" textAnchor="middle" className={styles.stampWord}>
          {word}
        </text>
      </g>
    </svg>
  )
}
