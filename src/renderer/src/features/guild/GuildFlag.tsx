import { useId } from 'react'
import type { PennantColor } from '../../../../shared/guild'
import { flagName, flagUrl, type SymbolCode } from './flags'
import styles from './GuildFlag.module.css'

// A bandeira de uma origem (ajuste 43): a do país ou um símbolo dourado num fundo de cor, sempre
// redonda. No alto de uma folha ela vem numa flâmula, entre louros, filha da bandeira grande
// da guilda. A cor da flâmula é ela que escolhe; a do app é marfim, que não briga com a de nenhum
// país e aparece nos dois temas. Nos
// lugares pequenos, onde os louros virariam um borrão, vem num medalhão com as quatro pontas do
// brasão. As cores são lisas, sem brilho de tecido. É decoração: quem diz a origem é o texto.

const PETAL = 'M0 -3C-6 -7 -5 -14 0 -13C5 -14 6 -7 0 -3Z'
const RAY = 'M-1.8 -8.5L0 -15L1.8 -8.5Z'
const LAUREL =
  'M5 12c2-4 6-4 8.5-1C11 14 8 14 5 12ZM9.5 8c-1-4 2-7 6-7C15 5 13 8 9.5 8ZM12.5 2C10-2 11-6 14.5-7.5C16-4 15.5-1 12.5 2ZM12.5-4C9-6 8.5-10 10.5-13C13.5-11 14.5-7 12.5-4Z'

const around = (count: number, d: string) =>
  Array.from({ length: count }, (_, index) => <path key={index} d={d} transform={`rotate(${(index * 360) / count})`} />)

const SYMBOL_ART: Record<SymbolCode, { cloth: string; art: React.ReactNode }> = {
  'simbolo-estrela': {
    cloth: '#1f5a57',
    art: (
      <>
        <path d="M-9.5 -9.5H9.5V9.5H-9.5Z" />
        <path d="M-9.5 -9.5H9.5V9.5H-9.5Z" transform="rotate(45)" />
        <circle r="5.5" fill="#1f5a57" />
        <circle r="2.4" />
      </>
    )
  },
  'simbolo-louros': {
    cloth: '#4d3a72',
    art: (
      <>
        <path d={LAUREL} />
        <path d={LAUREL} transform="scale(-1 1)" />
        <path d="M0 -5.6L1.4 -1.5H5.6L2.2 1L3.4 5L0 2.6L-3.4 5L-2.2 1L-5.6 -1.5H-1.4Z" />
      </>
    )
  },
  'simbolo-lua': {
    cloth: '#24335c',
    art: (
      <>
        <path d="M5 -13A13.5 13.5 0 1 0 13 6A11 11 0 0 1 5 -13Z" />
        <path d="M8 -6L9.3 -2.3L13 -1L9.3 .3L8 4L6.7 .3L3 -1L6.7 -2.3Z" />
      </>
    )
  },
  'simbolo-raio': { cloth: '#7a2e35', art: <path d="M3 -15L-9 2H-1L-4 15L9 -3H1Z" /> },
  'simbolo-sol': {
    cloth: '#96702a',
    art: (
      <>
        <circle r="6" />
        {around(8, RAY)}
      </>
    )
  },
  'simbolo-flor': {
    cloth: '#8a3f5a',
    art: (
      <>
        {around(5, PETAL)}
        <circle r="2.2" />
      </>
    )
  },
  'simbolo-ondas': {
    cloth: '#2f6276',
    art: (
      <path
        d="M-14 3C-9 -4 -5 -4 0 1C5 6 9 6 14 -1M-14 10C-9 3 -5 3 0 8C5 13 9 13 14 6M-14 -4C-9 -11 -5 -11 0 -6C5 -1 9 -1 14 -8"
        fill="none"
        stroke="#f0dca6"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    )
  },
  'simbolo-folha': {
    cloth: '#4b6b3c',
    art: (
      <path d="M-.8 14V0h1.6v14zM0 -14C5 -9 5 -4 0 0C-5 -4 -5 -9 0 -14ZM0 4C2 -2 7 -5 12 -5C12 1 7 5 0 4ZM0 4C-2 -2 -7 -5 -12 -5C-12 1 -7 5 0 4Z" />
    )
  },
  'simbolo-pena': {
    cloth: '#5a6078',
    art: (
      <>
        <path d="M-9 13C-6 0 0 -10 11 -14C12 -4 6 6 -5 9Z" />
        <path d="M-9 14C-4 4 2 -4 8 -10" fill="none" stroke="#5a6078" strokeWidth="1.4" />
      </>
    )
  }
}

// As folhas do ramo da esquerda, de baixo para cima. O da direita é o espelho.
const LEAVES = [
  'translate(-7.1 26.6) rotate(251) scale(0.56)',
  'translate(-7.1 26.6) rotate(319) scale(0.56)',
  'translate(-15.6 22.7) rotate(270) scale(0.53)',
  'translate(-15.6 22.7) rotate(338) scale(0.53)',
  'translate(-22.2 16.2) rotate(290) scale(0.51)',
  'translate(-22.2 16.2) rotate(358) scale(0.51)',
  'translate(-26.4 7.8) rotate(310) scale(0.48)',
  'translate(-26.4 7.8) rotate(18) scale(0.48)',
  'translate(-27.5 -1.4) rotate(329) scale(0.46)',
  'translate(-27.5 -1.4) rotate(37) scale(0.46)',
  'translate(-25.4 -10.5) rotate(348) scale(0.43)',
  'translate(-25.4 -10.5) rotate(56) scale(0.43)',
  'translate(-20.4 -18.4) rotate(42) scale(0.40)'
]
const STEM =
  'M-3.4 27.3L-8.1 26.3L-12.6 24.5L-16.6 21.9L-20.2 18.6L-23.2 14.8L-25.4 10.5L-26.9 5.9L-27.5 1.1L-27.2 -3.7L-26.2 -8.4L-24.3 -12.9L-21.7 -16.9'

// O pano de cada cor. Nos escuros, os louros são claros e sem contorno: o dourado não apareceria.
const CLOTHS: Record<PennantColor, { cloth: string; dark: boolean }> = {
  marfim: { cloth: '#f6ecd4', dark: false },
  vinho: { cloth: '#7a2e3a', dark: true },
  ameixa: { cloth: '#54406f', dark: true },
  petroleo: { cloth: '#1f5a5c', dark: true },
  'azul-noite': { cloth: '#24335f', dark: true }
}
const LIGHT_GOLD = '#f0dca6'

function Branch({ fill, line, outline }: { fill: string; line: string; outline: string }) {
  return (
    <>
      <path d={STEM} fill="none" stroke={line} strokeWidth="1.2" strokeLinecap="round" />
      <g fill={fill} stroke={outline} strokeWidth=".5">
        {LEAVES.map((place) => (
          <path key={place} d="M0 0C-4.2 -4 -4 -10 0 -15C4 -10 4.2 -4 0 0Z" transform={place} />
        ))}
      </g>
    </>
  )
}

// O centro do desenho é o centro da bandeira redonda.
const FRAMES = {
  pennant: { box: '-42 -45 84 108', ratio: 108 / 84, radius: 20.5 },
  medal: { box: '-42 -42 84 84', ratio: 1, radius: 26.5 }
}
const PENNANT = 'M-34 -37H34V39L0 57L-34 39Z'

interface GuildFlagProps {
  code: string
  width: number
  frame?: keyof typeof FRAMES
  /** A cor da flâmula (só no formato 'pennant'). */
  color?: PennantColor
}

export function GuildFlag({ code, width, frame = 'medal', color = 'marfim' }: GuildFlagProps) {
  const id = `flag-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const url = flagUrl(code)
  const symbol = SYMBOL_ART[code as SymbolCode] ?? SYMBOL_ART['simbolo-pena']
  const { box, ratio, radius } = FRAMES[frame]
  const gold = `url(#${id}-gold)`
  const { cloth, dark } = CLOTHS[color]
  const branch = dark
    ? { fill: LIGHT_GOLD, line: LIGHT_GOLD, outline: 'none' }
    : { fill: gold, line: '#a88136', outline: '#8c6626' }
  return (
    <svg
      className={styles.flag}
      viewBox={box}
      width={width}
      height={width * ratio}
      aria-hidden="true"
      data-flag={flagName(code)}
      data-color={frame === 'pennant' ? color : undefined}
    >
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a97d2f" />
          <stop offset=".3" stopColor="#ebd08c" />
          <stop offset=".55" stopColor="#a97d2f" />
          <stop offset=".75" stopColor="#f5e3ae" />
          <stop offset="1" stopColor="#8c6626" />
        </linearGradient>
        <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0c1430" stopOpacity=".22" />
          <stop offset="1" stopColor="#0c1430" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}-round`}>
          <circle r={radius} />
        </clipPath>
      </defs>
      {frame === 'pennant' ? (
        <>
          <path d={PENNANT} fill={cloth} />
          <path d="M-34 -37H34V-30H-34Z" fill={`url(#${id}-shade)`} />
          <path d={PENNANT} fill="none" stroke={gold} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M-29.5 -34V36.5L0 52L29.5 36.5V-34" fill="none" stroke={branch.line} strokeOpacity=".65" strokeWidth=".8" />
          <Branch {...branch} />
          <g transform="scale(-1 1)">
            <Branch {...branch} />
          </g>
          <circle r="22.5" fill={gold} />
          <path
            d="M0 34.4L1.4 38.6L5.6 40L1.4 41.4L0 45.6L-1.4 41.4L-5.6 40L-1.4 38.6Z"
            fill={branch.fill}
            stroke={branch.outline}
            strokeWidth=".4"
          />
          <g fill={gold} stroke="#8c6626" strokeWidth=".4">
            <rect x="-39" y="-40.2" width="78" height="4.4" rx="2.2" />
            <circle cx="-38" cy="-38" r="3.4" />
            <circle cx="38" cy="-38" r="3.4" />
          </g>
        </>
      ) : (
        <>
          {[0, 90, 180, 270].map((angle) => (
            <path key={angle} d="M-6 -31L0 -41L6 -31Z" transform={`rotate(${angle})`} fill={gold} />
          ))}
          <circle r="34" fill={gold} />
          <circle r="30.5" fill="#fffdf6" />
        </>
      )}
      <g clipPath={`url(#${id}-round)`}>
        {url ? (
          <image href={url} x={-radius} y={-radius} width={radius * 2} height={radius * 2} />
        ) : (
          <>
            <circle r={radius} fill={symbol.cloth} />
            <g transform={`scale(${radius / 23})`} fill="#f0dca6">
              {symbol.art}
            </g>
          </>
        )}
      </g>
      <circle r={radius} fill="none" stroke="#8c6626" strokeWidth=".9" />
    </svg>
  )
}
