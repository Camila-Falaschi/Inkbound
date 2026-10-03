import type { CoverColor } from '../../../shared/book'
import styles from './BookCover.module.css'

// Capa tipográfica: quando o livro não tem imagem, a capa é feita só com o
// título sobre uma cor (design: NewBook.dc.html). As cores da capa são fixas,
// iguais nos temas claro e escuro, como um livro de verdade.

interface CoverPalette {
  label: string
  background: string
  ink: string // cor do título e dos filetes
}

export const COVER_PALETTES: Record<CoverColor, CoverPalette> = {
  clay: { label: 'Argila', background: '#6E3E36', ink: '#F0E3CF' },
  green: { label: 'Verde biblioteca', background: '#2F4A43', ink: '#E8DBBE' },
  night: { label: 'Azul noite', background: '#2B3350', ink: '#E9E4F0' },
  ochre: { label: 'Ocre', background: '#8A6A2E', ink: '#F3E7CC' }, // tinta derivada
  paper: { label: 'Papel', background: '#EFE8DA', ink: '#2A2622' } // tinta derivada
}

export function BookCover({ title, color }: { title: string; color: CoverColor }) {
  const palette = COVER_PALETTES[color]
  // As cores entram como variáveis CSS, e o BookCover.module.css as usa.
  const colors = { '--cover-bg': palette.background, '--cover-ink': palette.ink } as React.CSSProperties
  const hasTitle = title.trim() !== ''

  return (
    <div className={styles.container}>
      <div className={styles.cover} style={colors}>
        <div className={styles.frame} />
        <span className={styles.rule} />
        <span className={hasTitle ? styles.title : `${styles.title} ${styles.untitled}`}>
          {hasTitle ? title : 'Sem título'}
        </span>
        <span className={styles.rule} />
      </div>
    </div>
  )
}
