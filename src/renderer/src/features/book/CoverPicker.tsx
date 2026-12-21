import { useId } from 'react'
import {
  COVER_ARTS,
  COVER_BOTTOMS,
  COVER_FRAMES,
  COVER_TOPS,
  type CoverColor,
  type CoverDesign
} from '../../../../shared/book'
import { COVER_PALETTES, GOLD } from '../../components/BookCover'
import {
  COVER_ART_NAMES,
  COVER_BOTTOM_NAMES,
  COVER_FRAME_NAMES,
  COVER_TOP_NAMES,
  artScale,
  coverArtSvg,
  coverBottomSvg,
  coverFrameSvg,
  coverTopSvg,
  type OrnamentColors
} from '../../components/coverOrnaments'
import styles from './CoverPicker.module.css'

// Os enfeites da capa em Editar informações e no Novo livro (ajuste 22): quatro grupos
// (o desenho do meio, a moldura, o de cima e o de baixo), cada opção com um desenho
// pequeno na cor da capa. A prévia grande, ao lado, mostra a capa inteira.

interface CoverPickerProps {
  color: CoverColor
  value: CoverDesign
  onChange: (cover: CoverDesign) => void
}

// Que pedaço da capa cada miniatura mostra (nas unidades da capa, 136 × 200).
const ART_VIEW = '22 14 100 94' // o desenho do meio, sem o resto
const FRAME_VIEW = '0 0 136 200' // a capa inteira
const TOP_VIEW = '38 10 68 34' // o alto da capa
const BOTTOM_VIEW = '50 152 44 24' // a parte de baixo

export function CoverPicker({ color, value, onChange }: CoverPickerProps) {
  const palette = COVER_PALETTES[color]
  // Um degradê dourado para todas as miniaturas; o id é único na página.
  const metalId = `picker-metal-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const colors: OrnamentColors = {
    background: palette.background,
    ink: palette.ink,
    title: palette.title,
    metal: `url(#${metalId})`,
    line: GOLD.line
  }
  const hasArt = value.art !== 'none'

  return (
    <fieldset className={styles.picker}>
      <legend className={styles.legend}>Enfeites da capa</legend>
      {/* O degradê fica num SVG escondido, e as miniaturas o usam pelo id. */}
      <svg width="0" height="0" className={styles.defs} aria-hidden="true">
        <defs>
          <linearGradient id={metalId} x1="0" y1="0" x2="1" y2="1">
            {GOLD.stops.map((stop, index) => (
              <stop key={stop} offset={GOLD.offsets[index]} stopColor={stop} />
            ))}
          </linearGradient>
        </defs>
      </svg>

      <OptionGroup
        label="Desenho"
        options={COVER_ARTS}
        names={COVER_ART_NAMES}
        selected={value.art}
        onSelect={(art) => onChange({ ...value, art })}
        viewBox={() => ART_VIEW}
        // A chuva desce da moldura: na miniatura, ela aparece com a moldura simples.
        draw={(art) => coverArtSvg(art, colors, artScale('single'))}
        background={palette.background}
      />
      <OptionGroup
        label="Moldura"
        options={COVER_FRAMES}
        names={COVER_FRAME_NAMES}
        selected={value.frame}
        onSelect={(frame) => onChange({ ...value, frame })}
        viewBox={() => FRAME_VIEW}
        draw={(frame) => coverFrameSvg(frame, colors, hasArt)}
        background={palette.background}
        tall
      />
      <div className={styles.pair}>
        <OptionGroup
          label="Em cima"
          options={COVER_TOPS}
          names={COVER_TOP_NAMES}
          selected={value.top}
          onSelect={(top) => onChange({ ...value, top })}
          viewBox={() => TOP_VIEW}
          draw={(top) => coverTopSvg(top, colors)}
          background={palette.background}
          wide
        />
        <OptionGroup
          label="Embaixo"
          options={COVER_BOTTOMS}
          names={COVER_BOTTOM_NAMES}
          selected={value.bottom}
          onSelect={(bottom) => onChange({ ...value, bottom })}
          viewBox={() => BOTTOM_VIEW}
          draw={(bottom) => coverBottomSvg(bottom, colors)}
          background={palette.background}
          wide
        />
      </div>
    </fieldset>
  )
}

interface OptionGroupProps<T extends string> {
  label: string
  options: readonly T[]
  names: Record<T, string>
  selected: T
  onSelect: (option: T) => void
  viewBox: (option: T) => string
  draw: (option: T) => string
  background: string
  tall?: boolean // miniatura em pé (a capa inteira)
  wide?: boolean // miniatura deitada (o alto ou a parte de baixo da capa)
}

function OptionGroup<T extends string>(props: OptionGroupProps<T>) {
  const { label, options, names, selected, onSelect, viewBox, draw, background } = props
  const shape = props.tall ? styles.tall : props.wide ? styles.wide : ''
  const labelId = useId()
  return (
    <div className={styles.group}>
      <span className={styles.groupLabel} id={labelId}>
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className={styles.options}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={option === selected}
            className={styles.option}
            onClick={() => onSelect(option)}
          >
            <svg
              className={`${styles.thumb} ${shape}`}
              viewBox={viewBox(option)}
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <rect x="-20" y="-20" width="180" height="240" fill={background} />
              {/* O desenho é texto SVG feito só com números e as cores da capa. */}
              <g dangerouslySetInnerHTML={{ __html: draw(option) }} />
            </svg>
            <span className={styles.name}>{names[option]}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
