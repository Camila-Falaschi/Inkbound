import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { DEFAULT_COVER_DESIGN, type CoverColor, type CoverDesign, type Shelf } from '../../../shared/book'
import styles from './BookCover.module.css'
import {
  coverArtSvg,
  coverBottomSvg,
  coverFrameSvg,
  coverTopSvg,
  visibleDesign,
  type OrnamentColors
} from './coverOrnaments'
import { WAX_SEAL_PATH } from './waxSeal'

// Capa tipográfica: quando o livro não tem imagem, a capa é feita com o título
// sobre uma cor. O desenho é a "capa dourada" do design de dezembro
// (NewBook.dc.html): contracapa, bloco de páginas, fita marcadora e a capa.
// Os enfeites da capa (o desenho do meio, a moldura, o de cima e o de baixo) cada livro
// escolhe em Editar informações (ajuste 22); os desenhos estão em coverOrnaments.ts.
// As cores da capa são fixas, iguais nos temas claro e escuro, como um livro de verdade.
//
// A estante muda a capa (V4, design: Library.dc.html): um livro concluído ganha o
// selo dourado "FIM"; um arquivado fica em couro, com prata no lugar do dourado.
//
// Com a imagem de capa que ela subiu (ajuste 24), a capa é só a imagem: ela preenche a
// capa e o que sobra é cortado (a capa é 2:3), sem título nem enfeites por cima, porque a
// imagem já vem com o título. O livro em volta (páginas, fita, selo FIM) continua.
// Com "side: 'back'", o mesmo livro visto por trás: a imagem da contracapa, com a lombada
// do outro lado e a fita saindo pela esquerda.

export interface CoverPalette {
  label: string
  background: string // a capa
  back: string // contracapa, que aparece atrás das páginas
  ink: string // filetes e ramos (também a linha da minicapa da barra lateral)
  title: string // título, estrelas e brilhos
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

// Livro arquivado: todos ficam iguais, em couro marrom (o "mundo" do arquivado no design).
// A fita não tem cor própria: é prateada, como a moldura.
const ARCHIVED_PALETTE: CoverPalette = {
  label: 'Arquivado',
  background: '#5B4733',
  back: '#3E3123',
  ink: '#C9D3DF',
  title: '#E9E1D2',
  ribbon: '',
  glow: 'rgba(200, 214, 232, 0.7)'
}

/** As cores com que um livro aparece: as da capa dele ou, se arquivado, as do couro. */
export function coverPalette(color: CoverColor, shelf: Shelf = 'writing'): CoverPalette {
  return shelf === 'archived' ? ARCHIVED_PALETTE : COVER_PALETTES[color]
}

// O metal das molduras: dourado (vivo) ou prata (arquivado), com os degradês do HANDOFF.
// A faixa com o nome de cada estante (features/library/Shelf.tsx) usa os mesmos.
export const GOLD = {
  stops: ['#7A5A22', '#EBD08C', '#A97D2F', '#F5E3AE', '#8C6626'],
  offsets: [0, 0.28, 0.52, 0.78, 1],
  line: '#C9A55C' // a moldura fina de dentro
}
export const SILVER = {
  stops: ['#6B7889', '#EEF2F7', '#97A6B8', '#F8FAFC', '#7C8A9C'],
  offsets: [0, 0.3, 0.55, 0.75, 1],
  line: '#C9D3DF'
}

/**
 * O degradê dos desenhos em arquivo (cover-art/). Ele se repete em faixas pela capa inteira, em
 * vez de se esticar em cada traço: assim até uma linha reta e fina brilha.
 */
export function FoilGradient({ id, metal }: { id: string; metal: typeof GOLD }) {
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" spreadMethod="reflect" x1="0" y1="0" x2="44" y2="54">
      <stop offset="0" stopColor={metal.stops[1]} />
      <stop offset="0.55" stopColor={metal.stops[2]} />
      <stop offset="1" stopColor={metal.stops[3]} />
    </linearGradient>
  )
}

const LONG_TITLE = 24

interface BookCoverProps {
  title: string
  color: CoverColor
  /** Em que estante o livro está. Sem estante (ex.: a prévia do Novo livro) = Em andamento. */
  shelf?: Shelf
  /** Os enfeites. Sem eles, a combinação padrão. */
  cover?: CoverDesign
  /** A imagem que ela subiu (data URL). Com ela, a capa é só a imagem. */
  image?: string
  /** O livro visto por trás (a contracapa, sempre com "image"). */
  side?: 'front' | 'back'
}

export function BookCover({
  title,
  color,
  shelf = 'writing',
  cover = DEFAULT_COVER_DESIGN,
  image,
  side = 'front'
}: BookCoverProps) {
  const archived = shelf === 'archived'
  const palette = coverPalette(color, shelf)
  const metal = archived ? SILVER : GOLD
  // O degradê do metal precisa de um id único na página, porque pode haver
  // várias capas ao mesmo tempo. O useId do React dá esse id; tiramos os
  // caracteres que não servem dentro de "url(#...)".
  const uniqueId = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const metalId = `cover-metal-${uniqueId}`
  const metalFill = `url(#${metalId})`
  const foilId = `cover-foil-${uniqueId}`
  const clipId = `cover-clip-${uniqueId}`
  const boardId = `cover-board-${uniqueId}`
  // As cores que o CSS usa (título, filetes e brilho) entram como variáveis.
  const colors = {
    '--cover-ink': palette.ink,
    '--cover-title': palette.title,
    '--cover-glow': palette.glow
  } as React.CSSProperties
  const hasTitle = title.trim() !== ''
  const { art, frame, top, bottom } = visibleDesign(cover)
  const hasArt = art !== 'none'
  // Título longo (mais de 24 letras) usa letra menor, para caber em até 5 linhas.
  // Com desenho, o título desce para baixo dele e fica um pouco menor.
  // Um título médio que ainda assim não coube (três linhas, com desenho) também diminui.
  const titleRef = useRef<HTMLSpanElement>(null)
  const [tight, setTight] = useState(false)
  useLayoutEffect(() => {
    setTight(false)
    const element = titleRef.current
    if (!element) return
    const measure = () => {
      // Não coube: passou do número de linhas, ou o título com os filetes ficou maior que o lugar dele.
      const area = element.parentElement
      const first = area?.firstElementChild
      const last = area?.lastElementChild
      const used = first && last ? last.getBoundingClientRect().bottom - first.getBoundingClientRect().top : 0
      const room = area?.getBoundingClientRect().height ?? 0
      if (element.scrollHeight > element.clientHeight + 2 || used > room + 1) setTight(true)
    }
    measure()
    // Mede de novo quando o título muda de tamanho: a letra acabou de carregar, ou a capa
    // estava escondida (na outra aba de Editar informações) e apareceu.
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [title, frame, hasArt, image])
  const titleClass = [
    styles.title,
    tight ? styles.tight : '',
    hasTitle ? '' : styles.untitled,
    title.trim().length > LONG_TITLE ? styles.long : ''
  ]
    .filter(Boolean)
    .join(' ')
  // Os enfeites chegam prontos em SVG (texto feito só com números e as cores acima).
  // Guardados entre um desenho e outro da tela: algumas molduras têm milhares de traços.
  const ornaments = useMemo(() => {
    const ornamentColors: OrnamentColors = {
      background: palette.background,
      ink: palette.ink,
      title: palette.title,
      metal: metalFill,
      foil: `url(#${foilId})`,
      line: metal.line
    }
    return {
      __html:
        coverFrameSvg(frame, ornamentColors, hasArt) +
        coverTopSvg(top, ornamentColors) +
        coverArtSvg(art, ornamentColors, frame) +
        coverBottomSvg(bottom, ornamentColors, hasArt, frame)
    }
  }, [art, frame, top, bottom, hasArt, palette, metal, metalFill, foilId])
  // Onde o título fica: embaixo do desenho, ou no lugar que as molduras e guirlandas deixam.
  const titleAreaClass = [
    styles.titleArea,
    hasArt ? styles.withArt : '',
    frame === 'dahlias' ? styles.dahlias : '',
    frame === 'flower-wreath' ? (hasArt ? styles.fullWreath : styles.wreath) : '',
    bottom === 'garland' && hasArt ? styles.aboveGarland : '',
    frame === 'sea' ? (hasArt ? styles.seaWithArt : styles.sea) : ''
  ]
    .filter(Boolean)
    .join(' ')

  // Visto por trás, o livro é o mesmo, espelhado: a lombada vai para a direita, as páginas
  // aparecem à esquerda e a fita sai do outro lado. A capa de trás fica em x de 10 a 146.
  const back = side === 'back'
  const mirror = back ? 'translate(146 0) scale(-1 1)' : undefined
  const boardX = back ? 10 : 0

  return (
    <div className={styles.container} style={colors}>
      <svg className={styles.book} viewBox="0 0 150 236" aria-hidden="true">
        <defs>
          <linearGradient id={metalId} x1="0" y1="0" x2="1" y2="1">
            {metal.stops.map((stop, index) => (
              <stop key={stop} offset={metal.offsets[index]} stopColor={stop} />
            ))}
          </linearGradient>
          <FoilGradient id={foilId} metal={metal} />
          {/* A capa sem a lombada: o Mar e as Dálias vão até a borda, e não passam dela. */}
          <clipPath id={boardId}>
            <rect x="10" y="0" width="126" height="200" rx="2" />
          </clipPath>
          {image && (
            <clipPath id={clipId}>
              <rect x={boardX} y="0" width="136" height="200" rx="3" />
            </clipPath>
          )}
        </defs>
        <g transform={mirror}>
          {/* Contracapa e bloco de páginas, com as linhas das folhas (mais gastas no arquivado). */}
          <rect x="6" y="6" width="140" height="206" rx="4" fill={palette.back} />
          <rect x="4" y="4" width="138" height="202" fill={archived ? '#EEE8DA' : '#F6F0E2'} />
          <path
            d="M8 202.5 H140 M8 204.5 H140 M137.5 8 V200 M139.5 8 V200"
            stroke={archived ? '#D0C6B2' : '#D6CAB2'}
            strokeWidth="0.8"
          />
          {/* Fita marcadora, saindo por baixo do livro. */}
          <path d="M108 194 H120 V234 L114 228 L108 234 Z" fill={archived ? metalFill : palette.ribbon} />
          {/* A capa. */}
          <rect x="0" y="0" width="136" height="200" rx="3" fill={palette.background} />
        </g>
        {/* A imagem que ela subiu: preenche a capa e corta o que sobra (fora do espelho,
            para aparecer do jeito que ela é). */}
        {image && (
          <image
            href={image}
            x={boardX}
            y="0"
            width="136"
            height="200"
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
          />
        )}
        {/* A lombada, mais escura (à esquerda; por trás, à direita). */}
        <rect x={back ? 136 : 0} y="0" width="10" height="200" rx="2" fill="rgba(0, 0, 0, 0.22)" />
        {/* Moldura, enfeite de cima, desenho do meio e enfeite de baixo (só sem imagem). */}
        {!image && <g clipPath={`url(#${boardId})`} dangerouslySetInnerHTML={ornaments} />}
        {/* Livro concluído: o selo dourado "FIM" no canto de baixo (o "THE END" do design). */}
        {shelf === 'completed' && !back && (
          <g transform="translate(88 150) scale(0.52)">
            <path d={WAX_SEAL_PATH} fill={metalFill} />
            <circle cx="40" cy="40" r="24" fill="none" stroke="#7A5A22" strokeWidth="2" />
            <text x="40" y="45" textAnchor="middle" className={styles.seal}>
              FIM
            </text>
          </g>
        )}
      </svg>
      {/* O título fica em HTML por cima do desenho: assim um título longo quebra
          em linhas e, se não couber, termina com "…". Com imagem, ela já traz o título. */}
      {!image && (
        <div className={titleAreaClass}>
          <span className={styles.rule} />
          <span ref={titleRef} className={titleClass}>{hasTitle ? title : 'Sem título'}</span>
          <span className={styles.rule} />
        </div>
      )}
    </div>
  )
}
