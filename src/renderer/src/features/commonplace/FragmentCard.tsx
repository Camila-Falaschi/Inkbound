import type { Fragment } from '../../../../shared/library-data'
import { MusicIcon } from '../../components/icons'
import { formatDayMonth } from '../../lib/format'
import { KIND_LABELS } from './kinds'
import styles from './FragmentCard.module.css'

// Um papel no mural do Commonplace (design: Commonplace.dc.html).
// Cada tipo tem o seu jeito: frase em Literata; citação com "— Fonte" embaixo;
// palavra grande, em itálico, com o significado; música com o ícone de nota.
// Embaixo de todos: o tipo e a data em que o fragmento foi guardado.
export function FragmentCard({ fragment }: { fragment: Fragment }) {
  return (
    <article className={styles.card}>
      <FragmentBody fragment={fragment} />
      <footer className={styles.meta}>
        <span>{KIND_LABELS[fragment.kind]}</span>
        <time dateTime={fragment.createdAt}>{formatDayMonth(fragment.createdAt)}</time>
      </footer>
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
