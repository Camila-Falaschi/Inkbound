import { useId, useState } from 'react'
import {
  COVER_ARTS,
  COVER_BOTTOMS,
  COVER_FRAMES,
  COVER_TOPS,
  RETIRED_COVER_OPTIONS,
  type CoverColor,
  type CoverDesign
} from '../../../../shared/book'
import { COVER_PALETTES, FoilGradient, GOLD } from '../../components/BookCover'
import {
  COVER_ART_NAMES,
  COVER_BOTTOM_NAMES,
  COVER_FRAME_NAMES,
  COVER_TOP_NAMES,
  coverArtSvg,
  coverBottomSvg,
  coverFrameSvg,
  coverTopSvg,
  visibleDesign,
  type OrnamentColors
} from '../../components/coverOrnaments'
import styles from './CoverPicker.module.css'

// Os enfeites da capa em Editar informações e no Novo livro (ajuste 22): quatro grupos
// (o desenho do meio, a moldura, o de cima e o de baixo), cada opção com um desenho
// pequeno na cor da capa. A prévia grande, ao lado, mostra a capa inteira. Os que saíram da
// lista (ajuste 37) só aparecem no livro que já usava um deles.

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
const GARLAND_VIEW = '24 138 98 50'

export function CoverPicker({ color, value, onChange }: CoverPickerProps) {
  const palette = COVER_PALETTES[color]
  // Um degradê dourado para todas as miniaturas; o id é único na página.
  const uniqueId = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const metalId = `picker-metal-${uniqueId}`
  const foilId = `picker-foil-${uniqueId}`
  // Os enfeites com que a tela abriu: um que saiu da lista continua à mão até ela fechar.
  const [initial] = useState(value)
  const available = <T extends string>(options: readonly T[], used: T): T[] =>
    options.filter((option) => option === used || !RETIRED_COVER_OPTIONS.includes(option))
  const colors: OrnamentColors = {
    background: palette.background,
    ink: palette.ink,
    title: palette.title,
    metal: `url(#${metalId})`,
    foil: `url(#${foilId})`,
    line: GOLD.line
  }
  const hasArt = value.art !== 'none'
  // Algumas molduras tomam o lugar de outros enfeites: a tela avisa, para não parecer defeito.
  const visible = visibleDesign(value)
  const hidden = [
    visible.art !== value.art ? 'o desenho' : '',
    visible.top !== value.top ? 'o enfeite de cima' : '',
    visible.bottom !== value.bottom ? 'o enfeite de baixo' : ''
  ].filter(Boolean)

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
          <FoilGradient id={foilId} metal={GOLD} />
        </defs>
      </svg>

      <OptionGroup
        label="Desenho"
        options={available(COVER_ARTS, initial.art)}
        names={COVER_ART_NAMES}
        selected={value.art}
        onSelect={(art) => onChange({ ...value, art })}
        viewBox={() => ART_VIEW}
        // A chuva desce da moldura: na miniatura, ela aparece com a moldura simples.
        draw={(art) => coverArtSvg(art, colors, 'single')}
        background={palette.background}
      />
      <OptionGroup
        label="Moldura"
        options={available(COVER_FRAMES, initial.frame)}
        names={COVER_FRAME_NAMES}
        selected={value.frame}
        onSelect={(frame) => onChange({ ...value, frame })}
        viewBox={() => FRAME_VIEW}
        draw={(frame) => coverFrameSvg(frame, colors, hasArt)}
        background={palette.background}
        tall
      />
      {hidden.length > 0 && (
        <p role="status" className={styles.hint}>
          Com a moldura {COVER_FRAME_NAMES[value.frame]}, {joinWithAnd(hidden)}{' '}
          {hidden.length > 1 ? 'não aparecem' : 'não aparece'}. Sua escolha fica guardada para quando você
          trocar de moldura.
        </p>
      )}
      <div className={styles.pair}>
        <OptionGroup
          label="Em cima"
          options={available(COVER_TOPS, initial.top)}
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
          options={available(COVER_BOTTOMS, initial.bottom)}
          names={COVER_BOTTOM_NAMES}
          selected={value.bottom}
          onSelect={(bottom) => onChange({ ...value, bottom })}
          // A guirlanda ocupa o pé da capa inteiro.
          viewBox={(bottom) => (bottom === 'garland' ? GARLAND_VIEW : BOTTOM_VIEW)}
          draw={(bottom) => coverBottomSvg(bottom, colors)}
          background={palette.background}
          wide
        />
      </div>
    </fieldset>
  )
}

/** "o desenho, o enfeite de cima e o enfeite de baixo". */
function joinWithAnd(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`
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
