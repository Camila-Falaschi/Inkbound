import type { Fragment, Tag } from '../../../../shared/library-data'
import { MusicIcon } from '../../components/icons'
import { SeparatedText } from '../../components/SeparatedText'
import { fragmentLabel, fragmentLook } from './filters'
import styles from './FragmentCard.module.css'

// Um papel no mural do Commonplace (ajuste 42, design "Páginas claras"): em cima, as tags (ou o
// tipo, se não tem nenhuma); depois o título, se houver, e o texto inteiro, cada um com o seu
// jeito (ver fragmentLook). Embaixo, a fonte da citação ou o significado da palavra.
//
// O cartão é um botão: clicar (ou Enter) abre o fragmento grande, na FragmentSheet, onde
// ficam a data, Guardar como quest · Editar · Excluir (ajuste 41).

interface FragmentCardProps {
  fragment: Fragment
  tags: Tag[]
  onOpen(): void
}

// Só <span>: dentro de um botão não cabem parágrafos.
export function FragmentCard({ fragment, tags, onOpen }: FragmentCardProps) {
  const { kind, title, text, source, meaning } = fragment
  return (
    <button
      type="button"
      className={styles.card}
      aria-haspopup="dialog"
      data-fragment={fragment.id}
      data-look={fragmentLook(fragment, tags)}
      onClick={onOpen}
    >
      <span className={styles.label}>
        {kind === 'music' && <MusicIcon />}
        {fragmentLabel(fragment, tags)}
      </span>
      {title && <span className={styles.title}>{title}</span>}
      <span className={styles.text}>
        <SeparatedText text={text} />
      </span>
      {kind === 'quote' && source && <span className={styles.extra}>— {source}</span>}
      {kind === 'word' && meaning && <span className={styles.extra}>{meaning}</span>}
    </button>
  )
}
