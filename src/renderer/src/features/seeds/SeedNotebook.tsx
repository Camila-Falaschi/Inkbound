import { SeparatedText } from '../../components/SeparatedText'
import { inspirationList } from '../../../../shared/labels'
import type { Seed } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { SparkleIcon, TrashIcon } from '../../components/icons'
import { LinkedText } from '../../components/LinkedText'
import { formatNumber, formatSince, plural } from '../../lib/format'
import { fragmentLine } from '../commonplace/fragmentLine'
import { questDateLabel, questLongDate, SIZE_LABELS } from './labels'
import styles from './SeedNotebook.module.css'

// A folha da quest aberta (design: QuestBoard.dc.html, "a notebook page"): uma folha
// quadriculada presa com um clipe, com tudo da quest: a faixa dourada com o número e o
// tamanho, o título, a ideia inteira e os fragmentos anexados. Embaixo, o carimbo
// ("pronta", ou "aceita" se uma quest antiga tem um conto começado) e "Pegue essa quest",
// que cria o livro (AJ20); depois, Editar e Excluir. Até o ajuste 3 (2026-12-16) era um caderno estreito ao lado do quadro; agora
// é a folha larga da tela da quest (SeedReadingScreen), com letra maior.

interface SeedNotebookProps {
  seed: Seed
  /** "Pegue essa quest": pergunta e cria o livro (ver useTakeQuest). */
  onTakeQuest(): void
  /** O livro está sendo criado: o botão fica desligado. */
  taking?: boolean
  onEdit(): void
  onTrash(): void
}

export function SeedNotebook({ seed, onTakeQuest, taking = false, onEdit, onTrash }: SeedNotebookProps) {
  const inspirations = inspirationList(seed.inspiration)
  const inspirationLabel = plural(inspirations.length, 'Inspiração', 'Inspirações')
  // Um conto começado, de antes da quest virar livro direto (um conto sem texto não conta).
  const story = seed.story && seed.story.wordCount > 0 ? seed.story : null
  return (
    // tabIndex -1 e data-quest-sheet: a tela devolve o foco à folha ao fechar o pergaminho.
    <aside
      className={styles.notebook}
      aria-label={`Quest de ${questLongDate(seed.createdAt)}`}
      tabIndex={-1}
      data-quest-sheet
    >
      <svg className={styles.clip} viewBox="0 0 22 56" aria-hidden="true">
        <path d="M7 44 V12 a5 5 0 0 1 10 0 V46 a8 8 0 0 1 -16 0 V18" />
      </svg>

      <h2 className={styles.banner}>
        <span className={styles.number}>{questDateLabel(seed.createdAt)}</span>
        {seed.size && <span className={styles.size}>{SIZE_LABELS[seed.size].toUpperCase()}</span>}
      </h2>

      {seed.title && <p className={styles.title}>{seed.title}</p>}
      <p className={styles.premise}>
        <SeparatedText text={seed.premise} />
      </p>

      {/* O que deu a ideia (desde 2026-12-17): logo abaixo dela. */}
      {inspirations.length > 0 && (
        <section className={styles.inspiration} aria-label={inspirationLabel}>
          <span className={styles.label} aria-hidden="true">
            {inspirationLabel}
          </span>
          <ul>
            {inspirations.map((line, index) => (
              <li key={index}>
                <LinkedText text={line} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {seed.fragments.length > 0 && (
        <section className={styles.fragments} aria-label="Fragmentos desta quest">
          <span className={styles.label} aria-hidden="true">
            Fragmentos
          </span>
          <ul>
            {seed.fragments.map((fragment) => (
              <li key={fragment.id} className={styles.fragment}>
                <SeparatedText text={fragmentLine(fragment)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {story && (
        <p className={styles.story}>
          Conto começado {formatSince(story.takenAt)} · {formatNumber(story.wordCount)}{' '}
          {plural(story.wordCount, 'palavra', 'palavras')}
        </p>
      )}

      <div className={styles.footer}>
        <Stamp taken={story !== null} />
        <Button onClick={onTakeQuest} disabled={taking}>
          <span className={styles.take}>
            <SparkleIcon size={13} />
            Pegue essa quest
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
