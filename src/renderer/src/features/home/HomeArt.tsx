import { useId } from 'react'
import type { CoverPalette } from '../../components/BookCover'
import { GOLD } from '../../components/BookCover'
import { WAX_SEAL_PATH } from '../../components/waxSeal'
import type { WritingDay } from '../../../../shared/library-data'
import { starLabel, starPath, weekSummary, weekTitle } from './home'
import styles from './HomeScreen.module.css'

// Os desenhos do Início (design: Home.dc.html), em SVG: o céu em aquarela, a semana
// como constelação, o fio com arabescos, a janela em arco do livro, a moldura da
// quest do dia e o selo de cera do Commonplace. As cores vêm dos tokens (--home-*);
// os metais e o lacre são objetos, com cores fixas (como as capas dos livros).

/** Um id para usar dentro do SVG (degradês e filtros precisam de um id único na página). */
function useSvgId(): string {
  return useId().replace(/[^a-zA-Z0-9_-]/g, '')
}

/** O degradê dourado do HANDOFF, num <defs>. */
function GoldGradient({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      {GOLD.stops.map((color, index) => (
        <stop key={index} offset={GOLD.offsets[index]} stopColor={color} />
      ))}
    </linearGradient>
  )
}

/** O brilho suave das estrelas. */
function GlowFilter({ id }: { id: string }) {
  return (
    <filter id={id} x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="2.4" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  )
}

// Nuvens (ajuste 18, 2026-12-17): três camadas de círculos, sem linhas. A de trás fica
// perto da cor do céu, a do meio um pouco mais clara e a da frente tem a cor da página,
// onde o céu se desfaz. As três passam por uma aquarela suave: ondas largas e pequenas na
// borda, levemente esfumadas (ela achou estranha a aquarela forte, que entortava demais).
// Por cima, o pó de ouro: pontinhos e três brilhos dourados, como folha de ouro numa
// aquarela (escolha dela entre três opções de dourado). Os arcos azuis de antes saíram:
// não seguiam as nuvens.
const CLOUDS: [number, number, number][] = [
  [30, 286, 56], [120, 270, 62], [214, 292, 52], [300, 266, 64], [398, 290, 54],
  [490, 270, 60], [584, 292, 50], [672, 268, 62], [768, 290, 54], [860, 272, 60],
  [952, 292, 52], [1044, 268, 64], [1140, 290, 54], [1232, 272, 60], [1330, 290, 56]
]

// O desenho tem 1356 de largura, como no design, mas as nuvens e o pó de ouro se repetem
// para os dois lados (de -600 a 1956): numa janela larga, o céu mostra mais nuvens em vez
// de crescer (crescer cortaria o alto do céu, com a estrela).
const VIEW = { x: -600, width: 2556 }
const repeated = (list: [number, number, number][]) =>
  [-1356, 0, 1356]
    .flatMap((shift) => list.map(([x, y, r]): [number, number, number] => [x + shift, y, r]))
    .filter(([x, , r]) => x + r > VIEW.x - 40 && x - r < VIEW.x + VIEW.width + 40)

const CLOUDS_FRONT = repeated(CLOUDS)
/** A camada do meio: as mesmas nuvens, mais altas e deslocadas (os montes se alternam). */
const CLOUDS_MID = CLOUDS_FRONT.map(([x, y, r]): [number, number, number] => [x + 46, y - 24, r])
/** A de trás: ainda mais alta, com nuvens um pouco maiores. */
const CLOUDS_BACK = CLOUDS_FRONT.map(([x, y, r]): [number, number, number] => [x + 18, y - 50, r + 4])

/** O pó de ouro: [x, y, raio] dos pontinhos, sobre o alto das nuvens. */
const GOLD_FLECKS: [number, number, number][] = [
  [30, 236, 1.6], [120, 224, 2.3], [236, 240, 1.6], [320, 256, 1.4], [410, 205, 2.6], [524, 234, 1.7],
  [636, 221, 2.1], [690, 248, 1.3], [744, 205, 1.6], [800, 253, 1.5], [880, 224, 2.6], [1010, 240, 1.7],
  [1096, 202, 2.2], [1170, 256, 1.4], [1220, 227, 1.7], [1320, 211, 2.1]
]
/** Os brilhos dourados: [x, y, tamanho]. */
const GOLD_SPARKLES: [number, number, number][] = [
  [470, 179, 12], [937, 189, 9], [1262, 172, 10]
]
const FLECKS_ALL = repeated(GOLD_FLECKS)
const SPARKLES_ALL = repeated(GOLD_SPARKLES)

/** Um brilho de quatro pontas, com os lados curvos. */
function sparklePath(x: number, y: number, size: number): string {
  const k = size * 0.18
  return (
    `M${x} ${y - size} Q${x + k} ${y - k} ${x + size} ${y} Q${x + k} ${y + k} ${x} ${y + size} ` +
    `Q${x - k} ${y + k} ${x - size} ${y} Q${x - k} ${y - k} ${x} ${y - size} Z`
  )
}

function CloudLayer({ clouds, className }: { clouds: [number, number, number][]; className: string | undefined }) {
  return (
    <g className={className}>
      {clouds.map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} />
      ))}
    </g>
  )
}

/**
 * O céu em aquarela no alto (de noite, no tema escuro). Só enfeite.
 * "xMidYMax slice": o desenho cobre a largura toda sem esticar (as nuvens continuam
 * redondas e ficam sempre no pé). Numa janela de até 2556 px, ele fica no tamanho do
 * design e só as pontas dos lados ficam de fora; numa ainda mais larga, ele cresce.
 */
export function Sky() {
  const id = useSvgId()
  return (
    <svg
      className={styles.sky}
      viewBox={`${VIEW.x} 0 ${VIEW.width} 320`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--home-sky-top)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--home-sky-mid)' }} />
          <stop offset="1" style={{ stopColor: 'var(--home-sky-bottom)' }} />
        </linearGradient>
        {/* A borda "molhada" da aquarela: um ruído que entorta o desenho. */}
        <filter id={`${id}-wc`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves={3} seed={7} result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale={22} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* A aquarela suave das nuvens: um ruído mais largo, que entorta pouco, e um leve
            esfumado para a borda não ficar serrilhada. */}
        <filter id={`${id}-soft`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.009" numOctaves={2} seed={7} result="noise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale={9}
            xChannelSelector="R"
            yChannelSelector="G"
            result="wavy"
          />
          <feGaussianBlur in="wavy" stdDeviation={0.8} />
        </filter>
        <GlowFilter id={`${id}-glow`} />
        {/* O pé das nuvens se desfaz no papel: a página tem textura, e a cor lisa da
            nuvem da frente deixava uma linha onde o céu acaba. A máscara vem depois do
            filtro de aquarela, então a borda suave continua. */}
        <linearGradient id={`${id}-fade`} gradientUnits="userSpaceOnUse" x1="0" y1="282" x2="0" y2="320">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id={`${id}-foot`} maskUnits="userSpaceOnUse" x={VIEW.x - 40} y="-40" width={VIEW.width + 80} height="400">
          <rect x={VIEW.x - 40} y="-40" width={VIEW.width + 80} height="400" fill={`url(#${id}-fade)`} />
        </mask>
      </defs>
      <rect
        x={VIEW.x - 30}
        y="-30"
        width={VIEW.width + 60}
        height="290"
        fill={`url(#${id}-sky)`}
        filter={`url(#${id}-wc)`}
      />
      <g className={styles.skyDots}>
        <circle cx="420" cy="40" r="1.6" />
        <circle cx="520" cy="96" r="1.2" />
        <circle cx="640" cy="30" r="1.4" />
        <circle cx="560" cy="160" r="1.1" />
        <circle cx="360" cy="150" r="1.3" />
        <path d={starPath(590, 72, 12)} filter={`url(#${id}-glow)`} />
      </g>
      <g filter={`url(#${id}-soft)`} mask={`url(#${id}-foot)`}>
        <CloudLayer clouds={CLOUDS_BACK} className={styles.cloudsBack} />
        <CloudLayer clouds={CLOUDS_MID} className={styles.cloudsMid} />
        <g className={styles.clouds}>
          {CLOUDS_FRONT.map(([cx, cy, r]) => (
            <circle key={cx} cx={cx} cy={cy} r={r} />
          ))}
          <rect x={VIEW.x - 20} y="300" width={VIEW.width + 40} height="40" />
        </g>
      </g>
      <g className={styles.cloudGold}>
        {FLECKS_ALL.map(([cx, cy, r]) => (
          <circle key={cx} cx={cx} cy={cy} r={r} />
        ))}
        {SPARKLES_ALL.map(([x, y, size]) => (
          <path key={x} d={sparklePath(x, y, size)} />
        ))}
      </g>
    </svg>
  )
}

// Onde fica cada dia na constelação (do mais antigo a hoje), como no design.
const STAR_POINTS: [number, number][] = [
  [30, 86], [104, 52], [178, 96], [252, 66], [326, 104], [400, 74], [474, 60]
]

/**
 * A semana como constelação: os dias escritos são estrelas douradas ligadas por um
 * fio de ouro; os outros, pontinhos; hoje tem um aro tracejado. O leitor de tela lê
 * a frase de weekSummary. past: uma semana de antes, em que o último dia não é hoje.
 */
export function WeekStars({ week, past }: { week: readonly WritingDay[]; past: boolean }) {
  const id = useSvgId()
  const points = week.map((day, index) => ({ day, point: STAR_POINTS[index]!, today: !past && index === week.length - 1 }))
  const written = points.filter(({ day }) => day.wrote)
  const line = (list: typeof points) => `M${list.map(({ point }) => point.join(' ')).join(' L')}`

  return (
    <svg className={styles.weekSky} viewBox="0 0 560 140" role="img" aria-label={weekSummary(week, past)}>
      <defs>
        <GlowFilter id={`${id}-glow`} />
      </defs>
      <text x="0" y="14" className={styles.weekTitle}>
        {weekTitle(week, past)}
      </text>
      <path d={line(points)} className={styles.weekPath} />
      {written.length > 1 && <path d={line(written)} className={styles.weekGold} filter={`url(#${id}-glow)`} />}
      {points.map(({ day, point: [x, y], today }) => (
        <g key={day.date}>
          {today && <circle cx={x} cy={y} r={today && day.wrote ? 17 : 9} className={styles.weekToday} />}
          {day.wrote ? (
            <path d={starPath(x, y, today ? 12 : 14)} className={styles.weekStar} filter={`url(#${id}-glow)`} />
          ) : (
            !today && <circle cx={x} cy={y} r={3} className={styles.weekDot} />
          )}
          <text
            x={x}
            y={y + (day.wrote ? 36 : today ? 30 : 26)}
            className={today ? `${styles.weekLabel} ${styles.weekLabelToday}` : styles.weekLabel}
          >
            {starLabel(day.date, today)}
          </text>
        </g>
      ))}
    </svg>
  )
}

/** O fio com dois arabescos e o losango dourado, embaixo do título. */
export function Flourish() {
  const id = useSvgId()
  return (
    <svg className={styles.flourish} viewBox="0 0 400 40" aria-hidden="true">
      <defs>
        <GoldGradient id={`${id}-gold`} />
      </defs>
      <g className={styles.flourishLine}>
        <path d="M190 20 C180 20 176 11 166 11 C157 11 154 21 161 23 C166 24.5 169 18 164 16.5" />
        <path d="M190 20 C180 20 176 29 166 29 C158 29 155 23 158 21" />
        <path d="M210 20 C220 20 224 11 234 11 C243 11 246 21 239 23 C234 24.5 231 18 236 16.5" />
        <path d="M210 20 C220 20 224 29 234 29 C242 29 245 23 242 21" />
      </g>
      <path d="M150 19.2 L6 20 L150 20.8 Z M250 19.2 L394 20 L250 20.8 Z" className={styles.flourishFill} />
      <path d="M200 8 L207 20 L200 32 L193 20 Z" fill={`url(#${id}-gold)`} />
    </svg>
  )
}

/** A moldura do "Continuar escrevendo": azul-marinho, cantos recortados, crista no alto. */
export function CartoucheFrame() {
  const id = useSvgId()
  return (
    <svg className={styles.cartoucheFrame} viewBox="0 0 864 200" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <GoldGradient id={`${id}-gold`} />
        <GlowFilter id={`${id}-glow`} />
      </defs>
      <path
        d="M24 16 H840 A18 18 0 0 0 858 34 V166 A18 18 0 0 0 840 184 H24 A18 18 0 0 0 6 166 V34 A18 18 0 0 0 24 16 Z"
        className={styles.cartoucheBody}
        stroke={`url(#${id}-gold)`}
        strokeWidth="3"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M28 24 H836 A12 12 0 0 0 850 38 V162 A12 12 0 0 0 836 176 H28 A12 12 0 0 0 14 162 V38 A12 12 0 0 0 28 24 Z"
        fill="none"
        stroke={GOLD.line}
        strokeWidth="0.9"
        vectorEffect="non-scaling-stroke"
      />
      <path d="M372 16 C386 -2 478 -2 492 16 Z" className={styles.cartoucheBody} stroke={`url(#${id}-gold)`} strokeWidth="2.4" />
      <path d="M432 1 L438 8 L432 15 L426 8 Z" fill={`url(#${id}-gold)`} />
      <path d={starPath(650, 90, 20)} className={styles.cartoucheStar} filter={`url(#${id}-glow)`} />
    </svg>
  )
}

/** O mundo do livro, por uma janela em arco, nas cores da capa. */
export function BookWindow({ palette }: { palette: CoverPalette }) {
  const id = useSvgId()
  return (
    <svg className={styles.window} viewBox="0 0 160 216" aria-hidden="true">
      <defs>
        <GoldGradient id={`${id}-gold`} />
      </defs>
      <path d="M10 210 V80 A70 70 0 0 1 150 80 V210 Z" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="3" />
      <path d="M20 202 V80 A60 60 0 0 1 140 80 V202 Z" fill={palette.back} stroke={GOLD.line} />
      <circle cx="104" cy="70" r="16" fill={palette.ribbon} opacity="0.25" />
      <circle cx="104" cy="70" r="7" fill={palette.title} />
      <g fill={GOLD.stops[1]}>
        <circle cx="40" cy="150" r="3" />
        <circle cx="62" cy="138" r="2.4" />
        <circle cx="92" cy="146" r="3" />
        <circle cx="120" cy="132" r="2.2" />
      </g>
      <path
        d="M20 202 V176 H34 V160 H50 V172 H66 V150 H80 V168 H98 V156 H112 V176 H140 V202 Z"
        fill="rgba(0, 0, 0, 0.45)"
      />
    </svg>
  )
}

/** A moldura da quest do dia: uma carta dourada com o céu da noite num arco. */
export function QuestFrame() {
  const id = useSvgId()
  return (
    <svg className={styles.questFrame} viewBox="0 0 330 360" aria-hidden="true">
      <defs>
        <GoldGradient id={`${id}-gold`} />
        <GlowFilter id={`${id}-glow`} />
        <linearGradient id={`${id}-night`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#16203B" />
          <stop offset="1" stopColor="#2E4470" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="322" height="352" rx="14" className={styles.questPaper} stroke={`url(#${id}-gold)`} strokeWidth="5" />
      <rect x="15" y="15" width="300" height="330" rx="7" fill="none" stroke={GOLD.line} />
      <path d="M40 176 V104 A125 80 0 0 1 290 104 V176 Z" fill={`url(#${id}-night)`} stroke={GOLD.line} strokeWidth="1.2" />
      <g fill="#FFFFFF">
        <circle cx="80" cy="120" r="1.3" />
        <circle cx="250" cy="96" r="1.1" />
        <circle cx="220" cy="150" r="1.4" />
        <circle cx="110" cy="160" r="1" />
      </g>
      <path d={starPath(165, 112, 46)} fill={GOLD.stops[3]} filter={`url(#${id}-glow)`} />
      <path d="M40 176 L80 160 L120 170 L165 150 L210 168 L250 158 L290 172 V176 Z" fill="#0F1730" />
      <path
        d="M24 24 l10 0 M24 24 l0 10 M306 24 l-10 0 M306 24 l0 10 M24 336 l10 0 M24 336 l0 -10 M306 336 l-10 0 M306 336 l0 -10"
        stroke="#B08A3E"
        strokeWidth="1.6"
      />
    </svg>
  )
}

// O lacre vermelho do Commonplace (o mesmo vermelho do selo "Pode virar livro").
const RED_SEAL = { wax: '#8E2B2B', face: '#9E3434', edge: '#6E1D1D' }

/** O selo de cera com o "I" de Inkbound, no canto do fragmento do dia. */
export function RedSeal() {
  return (
    <svg className={styles.seal} viewBox="0 0 80 80" aria-hidden="true">
      <path d={WAX_SEAL_PATH} fill={RED_SEAL.wax} />
      <circle cx="40" cy="40" r="24" fill={RED_SEAL.face} stroke={RED_SEAL.edge} strokeWidth="2" />
      <text x="40" y="51" textAnchor="middle" className={styles.sealLetter} fill={RED_SEAL.edge}>
        I
      </text>
    </svg>
  )
}

/** O fio curto com o losango, embaixo do fragmento. */
export function SmallFlourish() {
  const id = useSvgId()
  return (
    <svg className={styles.smallFlourish} viewBox="0 0 120 12" aria-hidden="true">
      <defs>
        <GoldGradient id={`${id}-gold`} />
      </defs>
      <path d="M2 6 L90 5.5 L90 6.5 Z" className={styles.flourishFill} />
      <path d="M96 6 l5 -5 5 5 -5 5z" fill={`url(#${id}-gold)`} />
      <circle cx="114" cy="6" r="1.6" className={styles.flourishFill} />
    </svg>
  )
}
