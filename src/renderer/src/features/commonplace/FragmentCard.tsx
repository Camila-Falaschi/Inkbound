import { useRef, useState } from 'react'
import type { Fragment, FragmentInput } from '../../../../shared/library-data'
import { MusicIcon, SeedIcon, TrashIcon } from '../../components/icons'
import { formatDayMonth } from '../../lib/format'
import { FragmentEditor } from './FragmentEditor'
import { KIND_LABELS } from './kinds'
import styles from './FragmentCard.module.css'

// Um papel no mural do Commonplace (design: Commonplace.dc.html).
// Cada tipo tem o seu jeito: frase em Literata; citação com "— Fonte" embaixo;
// palavra grande, em itálico, com o significado; música com o ícone de nota.
// Embaixo de todos: o tipo, os humores ("Frase · melancolia · mar") e a data.
//
// Selecionar = o cartão ter o foco. Clicar nele (ou chegar com Tab) seleciona e
// mostra Guardar como quest · Editar · Excluir; clicar fora, Tab para longe ou Esc
// tira a seleção.
// Como só um elemento tem o foco por vez, só um cartão fica selecionado.
// A aparência vem do CSS (:focus-within), sem estado no React.

interface FragmentCardProps {
  fragment: Fragment
  /** Escondido pelo filtro. O cartão continua montado: uma edição aberta não se perde. */
  hidden: boolean
  /** Salva a edição e devolve se deu certo. */
  onEdit(input: FragmentInput): Promise<boolean>
  onTrash(): void
  /** "Guardar como quest": abre o quadro com uma quest nova a partir deste fragmento. */
  onPinAsSeed(): void
}

export function FragmentCard({ fragment, hidden, onEdit, onTrash, onPinAsSeed }: FragmentCardProps) {
  const [editing, setEditing] = useState(false)
  const cardRef = useRef<HTMLElement>(null)

  // Ao fechar a edição, o foco volta para o cartão: ele continua selecionado.
  function finishEditing() {
    setEditing(false)
    cardRef.current?.focus()
  }

  // Esc tira a seleção. (Durante a edição, o Esc é do formulário: cancela.)
  function deselectOnEscape(event: React.KeyboardEvent) {
    if (event.key === 'Escape' && !editing && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  }

  return (
    <article
      ref={cardRef}
      tabIndex={0}
      hidden={hidden}
      className={styles.card}
      data-editing={editing || undefined}
      onKeyDown={deselectOnEscape}
    >
      {editing ? (
        <FragmentEditor fragment={fragment} onSave={onEdit} onClose={finishEditing} />
      ) : (
        <>
          <FragmentBody fragment={fragment} />
          <footer className={styles.meta}>
            <span>{[KIND_LABELS[fragment.kind], ...fragment.moods].join(' · ')}</span>
            <time dateTime={fragment.createdAt}>{formatDayMonth(fragment.createdAt)}</time>
          </footer>
          <div className={styles.actions}>
            <button type="button" className={styles.pinAsSeed} onClick={onPinAsSeed}>
              <SeedIcon size={13} />
              Guardar como quest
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

function FragmentBody({ fragment }: { fragment: Fragment }) {
  switch (fragment.kind) {
    case 'phrase':
      return <p className={styles.text}>{fragment.text}</p>
    case 'quote':
      return (
        <>
          <p className={styles.text}>{fragment.text}</p>
          {fragment.source && <span className={styles.source}>— {fragment.source}</span>}
        </>
      )
    case 'word':
      return (
        <span className={styles.wordBlock}>
          <span className={styles.word}>{fragment.text}</span>
          {fragment.meaning && <span className={styles.meaning}>{fragment.meaning}</span>}
        </span>
      )
    case 'music':
      return (
        <span className={styles.musicBlock}>
          <span className={styles.musicIcon}>
            <MusicIcon />
          </span>
          <span className={styles.musicText}>{fragment.text}</span>
        </span>
      )
  }
}
