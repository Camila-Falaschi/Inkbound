import { useRef, useState } from 'react'
import type { Seed, SeedInput } from '../../../../shared/library-data'
import { TrashIcon } from '../../components/icons'
import { SIZE_LABELS } from './labels'
import { PullDots } from './Pull'
import { SeedForm } from './SeedForm'
import styles from './SeedPaper.module.css'

// Um papel pregado no quadro (design: StorySeeds.dc.html): o alfinete em cima, o
// tamanho em maiúsculas e o pull em bolinhas; a ideia em Literata (com título, o
// título em negrito e a ideia embaixo, menor); os humores em etiquetas.
// Cada papel fica um pouco torto, sempre do mesmo jeito (ver tiltFor).
//
// Selecionar = o papel ter o foco (como os cartões do Commonplace): clicar nele ou
// chegar com Tab mostra Editar · Excluir; clicar fora, Tab para longe ou Esc tira a
// seleção. Editar transforma o papel no formulário, reto, ocupando a linha inteira.

interface SeedPaperProps {
  seed: Seed
  /** Salva a edição e devolve se deu certo. */
  onEdit(input: SeedInput): Promise<boolean>
  onTrash(): void
}

export function SeedPaper({ seed, onEdit, onTrash }: SeedPaperProps) {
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
          initial={{ title: seed.title, premise: seed.premise, size: seed.size, pull: seed.pull, moods: seed.moods }}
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
          {seed.moods.length > 0 && (
            <div className={styles.moods}>
              {seed.moods.map((mood) => (
                <span key={mood} className={styles.mood}>
                  {mood}
                </span>
              ))}
            </div>
          )}
          <div className={styles.actions}>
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
