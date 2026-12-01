import type { StructureNode } from '../../../../shared/manuscript'
import type { BookReference } from '../../../../shared/references'
import { CloseIcon } from '../../components/icons'
import { referenceWhere, type ReferenceGroup } from './list'
import styles from '../comments/CommentsScreen.module.css'

// A aba Referências da tela "Comentários e referências" (etapa R2; design:
// CommentsList.dc.html): a lista, por capítulo, e o painel da referência escolhida.
// Usa o CSS da tela de Comentários, para as duas abas ficarem iguais.

interface ListProps {
  groups: ReferenceGroup[]
  nodes: StructureNode[]
  selectedId: string | null
  /** Para onde leva cada uma ("Capítulo 3 · Lanternas"). */
  targetLabel(reference: BookReference): string
  onSelect(reference: BookReference): void
}

export function ReferenceGroups({ groups, nodes, selectedId, targetLabel, onSelect }: ListProps) {
  return groups.map((group) => (
    <section key={group.chapterId} className={styles.group}>
      <h2 className={styles.groupTitle}>{group.heading}</h2>
      {group.references.map((reference) => (
        <button
          key={reference.referenceId}
          type="button"
          className={styles.row}
          data-reference-row={reference.referenceId}
          aria-pressed={reference.referenceId === selectedId}
          // A bolinha na cor de destaque (no design, a cor das referências).
          style={{ '--kind-color': 'var(--color-accent)' } as React.CSSProperties}
          onClick={() => onSelect(reference)}
        >
          <span className={styles.dot} aria-hidden="true" />
          <span className={styles.rowText}>
            <span className={styles.quote}>“{reference.quote}”</span>
            <span className={styles.body}>Leva a {targetLabel(reference)}</span>
            <span className={styles.meta}>{referenceWhere(reference, nodes)}</span>
          </span>
        </button>
      ))}
    </section>
  ))
}

interface PanelProps {
  reference: BookReference
  nodes: StructureNode[]
  targetLabel: string
  /** A cena do destino ("Abrir o destino"); null = o destino não existe mais. */
  targetSceneId: string | null
  onClose(): void
  onGo(): void
  onOpenTarget(): void
}

/** O painel à direita: a referência escolhida, onde ela está, para onde leva e as ações. */
export function ReferencePanel({ reference, nodes, targetLabel, targetSceneId, onClose, onGo, onOpenTarget }: PanelProps) {
  return (
    <aside
      aria-label="Referência escolhida"
      className={styles.panel}
      style={{ '--kind-color': 'var(--color-accent)' } as React.CSSProperties}
    >
      <div className={styles.panelHead}>
        <span className={styles.panelLabel}>REFERÊNCIA</span>
        <button type="button" className={styles.close} aria-label="Fechar o painel" onClick={onClose}>
          <CloseIcon size={14} />
        </button>
      </div>

      <blockquote className={styles.panelBody}>“{reference.quote}”</blockquote>

      <dl className={styles.details}>
        <div>
          <dt>Onde</dt>
          <dd>{referenceWhere(reference, nodes)}</dd>
        </div>
        <div>
          <dt>Leva a</dt>
          <dd>{targetLabel}</dd>
        </div>
      </dl>

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onGo}>
          Ir ao trecho
        </button>
        <button type="button" className={styles.secondary} disabled={!targetSceneId} onClick={onOpenTarget}>
          Abrir o destino
        </button>
      </div>
    </aside>
  )
}
