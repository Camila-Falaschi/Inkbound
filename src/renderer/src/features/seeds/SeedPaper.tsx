import { useRef, useState } from 'react'
import type { Seed, SeedInput } from '../../../../shared/library-data'
import { TrashIcon } from '../../components/icons'
import { formatNumber, plural } from '../../lib/format'
import { fragmentLine } from '../commonplace/fragmentLine'
import { SIZE_LABELS } from './labels'
import { PullDots } from './Pull'
import { SeedForm } from './SeedForm'
import styles from './SeedPaper.module.css'

// Um papel pregado no quadro (design: StorySeeds.dc.html): o alfinete em cima, o
// tamanho em maiúsculas e o pull em bolinhas; a ideia em Literata (com título, o
// título em negrito e a ideia embaixo, menor); os humores em etiquetas.
// Cada papel fica um pouco torto, sempre do mesmo jeito (ver tiltFor). Com fragmentos
// anexados, a etiqueta "2 fragmentos"; a lista deles aparece com o papel selecionado.
//
// Selecionar = o papel ter o foco (como os cartões do Commonplace): clicar nele ou
// chegar com Tab mostra Pegue essa quest · Editar · Excluir; clicar fora, Tab para
// longe ou Esc tira a seleção. Editar transforma o papel no formulário, reto,
// ocupando a linha inteira. Com a quest aceita, o papel ganha um sinal discreto
// ("642 palavras") e o botão vira "Continuar o conto".

interface SeedPaperProps {
  seed: Seed
  /** "Pegue essa quest" / "Continuar o conto": abre o conto. */
  onTakeQuest(): void
  /** Salva a edição e devolve se deu certo. */
  onEdit(input: SeedInput): Promise<boolean>
  onTrash(): void
}

export function SeedPaper({ seed, onTakeQuest, onEdit, onTrash }: SeedPaperProps) {
  const [editing, setEditing] = useState(false)
  const paperRef = useRef<HTMLElement>(null)

  // Ao fechar a edição, o foco volta para o papel: ele continua selecionado (e, se o
  // pull mudou e ele foi para outro lugar do quadro, a tela rola até ele).
  function finishEditing() {
    setEditing(false)
    paperRef.current?.focus()
  }

  async function save(input: SeedInput): Promise<boolean> {
    const saved = await onEdit(input)
    if (saved) finishEditing()
    return saved
  }

  // Esc tira a seleção. (Durante a edição, o Esc é do formulário: cancela.)
  function deselectOnEscape(event: React.KeyboardEvent) {
    if (event.key === 'Escape' && !editing && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  }

  return (
    <article
      ref={paperRef}
      tabIndex={0}
      className={editing ? styles.editing : styles.paper}
      data-seed-id={seed.id}
      style={editing ? undefined : ({ '--tilt': `${tiltFor(seed.id)}deg` } as React.CSSProperties)}
      onKeyDown={deselectOnEscape}
    >
      {editing ? (
        <SeedForm
          initial={{
            title: seed.title,
            premise: seed.premise,
            size: seed.size,
            pull: seed.pull,
            moods: seed.moods,
            fragmentIds: seed.fragments.map((fragment) => fragment.id)
          }}
          attached={seed.fragments}
          submitLabel="Salvar"
          onSave={save}
          onCancel={finishEditing}
        />
      ) : (
        <>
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
          {(seed.moods.length > 0 || seed.fragments.length > 0 || seed.story) && (
            <div className={styles.moods}>
              {seed.moods.map((mood) => (
                <span key={mood} className={styles.mood}>
                  {mood}
                </span>
              ))}
              {seed.fragments.length > 0 && (
                <span className={styles.fragmentCount}>
                  {seed.fragments.length} {plural(seed.fragments.length, 'fragmento', 'fragmentos')}
                </span>
              )}
              {seed.story && (
                <span className={styles.storySign}>
                  {seed.story.wordCount > 0
                    ? `${formatNumber(seed.story.wordCount)} ${plural(seed.story.wordCount, 'palavra', 'palavras')}`
                    : 'Quest aceita'}
                </span>
              )}
            </div>
          )}
          {seed.fragments.length > 0 && (
            <ul className={styles.fragments} aria-label="Fragmentos anexados">
              {seed.fragments.map((fragment) => (
                <li key={fragment.id}>{fragmentLine(fragment)}</li>
              ))}
            </ul>
          )}
          <div className={styles.actions}>
            <button type="button" className={`${styles.action} ${styles.quest}`} onClick={onTakeQuest}>
              {seed.story ? 'Continuar o conto' : 'Pegue essa quest'}
            </button>
            <button type="button" className={styles.action} onClick={() => setEditing(true)}>
              Editar
            </button>
            <button type="button" className={styles.action} onClick={onTrash}>
              <TrashIcon size={13} />
              Excluir
            </button>
          </div>
        </>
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
