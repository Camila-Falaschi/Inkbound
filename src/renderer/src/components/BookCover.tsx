import { useId } from 'react'
import type { CoverColor } from '../../../shared/book'
import styles from './BookCover.module.css'

// Capa tipográfica: quando o livro não tem imagem, a capa é feita com o título
// sobre uma cor. O desenho é a "capa dourada" do design de dezembro
// (NewBook.dc.html): contracapa, bloco de páginas, fita marcadora, a capa com
// moldura dupla dourada, um arco no alto e uma estrela embaixo.
// As cores da capa são fixas, iguais nos temas claro e escuro, como um livro de verdade.

interface CoverPalette {
  label: string
  background: string // a capa
  back: string // contracapa, que aparece atrás das páginas
  ink: string // filetes e arco (também a linha da minicapa da barra lateral)
  title: string // título e estrela
  ribbon: string // fita marcadora
  glow: string // brilho em volta do livro
}

export const COVER_PALETTES: Record<CoverColor, CoverPalette> = {
  clay: {
    label: 'Argila',
    background: '#6E3E36',
    back: '#42221D',
    ink: '#F0E3CF',
    title: '#F2DFA6',
    ribbon: '#E2BC6A',
    glow: 'rgba(242, 178, 92, 0.4)'
  },
  green: {
    label: 'Verde biblioteca',
    background: '#2F4A43',
    back: '#163029',
    ink: '#E8DBBE',
    title: '#F2DFA6',
    ribbon: '#7FE0D0',
    glow: 'rgba(127, 224, 208, 0.5)'
  },
  night: {
    label: 'Azul noite',
    background: '#2B3350',
    back: '#1A2036',
    ink: '#E9E4F0',
    title: '#F2DFA6',
    ribbon: '#B9A6FF',
    glow: 'rgba(185, 166, 255, 0.5)'
  },
  // Ocre e Papel não aparecem nos livros do design: as cores foram derivadas.
  ochre: {
    label: 'Ocre',
    background: '#8A6A2E',
    back: '#4F3A12',
    ink: '#F3E7CC',
    title: '#F8EBC8',
    ribbon: '#7A3E2E',
    glow: 'rgba(226, 188, 106, 0.45)'
  },
  paper: {
    label: 'Papel',
    background: '#EFE8DA',
    back: '#CFC3AC',
    ink: '#B08A3E',
    title: '#1E2A4A',
    ribbon: '#1E2A4A',
    glow: 'rgba(176, 138, 62, 0.3)'
  }
}

const LONG_TITLE = 24

export function BookCover({ title, color }: { title: string; color: CoverColor }) {
  const palette = COVER_PALETTES[color]
  // O degradê dourado precisa de um id único na página, porque pode haver
  // várias capas ao mesmo tempo. O useId do React dá esse id; tiramos os
  // caracteres que não servem dentro de "url(#...)".
  const goldId = `cover-gold-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const gold = `url(#${goldId})`
  // As cores que o CSS usa (título, filetes e brilho) entram como variáveis.
  const colors = {
    '--cover-ink': palette.ink,
    '--cover-title': palette.title,
    '--cover-glow': palette.glow
  } as React.CSSProperties
  const hasTitle = title.trim() !== ''
  // Título longo (mais de 24 letras) usa letra menor, para caber em até 5 linhas.
  const titleClass = [
    styles.title,
    hasTitle ? '' : styles.untitled,
    title.trim().length > LONG_TITLE ? styles.long : ''
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={styles.container} style={colors}>
      <svg className={styles.book} viewBox="0 0 150 236" aria-hidden="true">
        <defs>
          <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7A5A22" />
            <stop offset="0.28" stopColor="#EBD08C" />
            <stop offset="0.52" stopColor="#A97D2F" />
            <stop offset="0.78" stopColor="#F5E3AE" />
            <stop offset="1" stopColor="#8C6626" />
          </linearGradient>
        </defs>
        {/* Contracapa e bloco de páginas, com as linhas das folhas. */}
        <rect x="6" y="6" width="140" height="206" rx="4" fill={palette.back} />
        <rect x="4" y="4" width="138" height="202" fill="#F6F0E2" />
        <path d="M8 202.5 H140 M8 204.5 H140 M137.5 8 V200 M139.5 8 V200" stroke="#D6CAB2" strokeWidth="0.8" />
        {/* Fita marcadora, saindo por baixo do livro. */}
        <path d="M108 194 H120 V234 L114 228 L108 234 Z" fill={palette.ribbon} />
        {/* A capa, com a lombada mais escura à esquerda. */}
        <rect x="0" y="0" width="136" height="200" rx="3" fill={palette.background} />
        <rect x="0" y="0" width="10" height="200" rx="2" fill="rgba(0, 0, 0, 0.22)" />
        {/* Moldura dupla dourada. */}
        <rect x="18" y="12" width="108" height="176" rx="2" fill="none" stroke={gold} strokeWidth="1.4" />
        <rect x="22" y="16" width="100" height="168" fill="none" stroke="#C9A55C" strokeWidth="0.5" />
        {/* Arco no alto, com um losango dourado. */}
        <path d="M52 36 V24 A20 20 0 0 1 92 24 V36" fill="none" stroke={palette.ink} strokeWidth="1" />
        <path d="M72 18 L75 22 L72 26 L69 22 Z" fill={gold} />
        {/* Estrela de quatro pontas embaixo. */}
        <path d="M72 158 Q72 164 78 164 Q72 164 72 170 Q72 164 66 164 Q72 164 72 158 Z" fill={palette.title} />
      </svg>
      {/* O título fica em HTML por cima do desenho: assim um título longo quebra
          em linhas e, se não couber, termina com "…". */}
      <div className={styles.titleArea}>
        <span className={styles.rule} />
        <span className={titleClass}>
          {hasTitle ? title : 'Sem título'}
        </span>
        <span className={styles.rule} />
      </div>
    </div>
  )
}
