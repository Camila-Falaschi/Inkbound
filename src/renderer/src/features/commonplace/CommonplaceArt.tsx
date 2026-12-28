import { memo, useId } from 'react'
import { cornerBranches, gardenBranches, leafPath, potBranches, type Branch } from './plants'
import styles from './CommonplaceArt.module.css'

// Os desenhos do Commonplace (ajuste 42, design "Páginas claras" aprovado em 2026-12-28): os
// ramos no canto, o jardim no pé da página e o cantinho com o vaso, o gato dormindo em cima
// dos livros e o café. São só enfeite: nada recebe clique nem aparece no leitor de tela.
// As contas das folhas ficam em plants.ts; as cores, nos tokens (--plant-*, --cat-*).

const CORNER = cornerBranches()
const GARDEN = gardenBranches()
const POT = potBranches()

function BranchDrawing({ branch }: { branch: Branch }) {
  const { curve, leaves, fruits, leafWidth } = branch
  return (
    <>
      <path
        d={`M${curve[0].join(' ')}C${curve[1].join(' ')} ${curve[2].join(' ')} ${curve[3].join(' ')}`}
        fill="none"
        stroke={branch.stem}
        strokeWidth={branch.stemWidth}
        strokeLinecap="round"
      />
      {leaves.map(({ x, y, angle, length, color }, index) => (
        <g key={index} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)})`}>
          <path d={leafPath(length, leafWidth)} fill={color} />
          <path
            d={`M0 0Q${(length * 0.5).toFixed(1)} ${(-length * 0.025).toFixed(1)} ${(length * 0.92).toFixed(1)} 0`}
            fill="none"
            stroke="var(--commonplace-bg)"
            strokeOpacity={0.45}
            strokeWidth={0.8}
          />
        </g>
      ))}
      {fruits.map(({ from, at }, index) => (
        <g key={index}>
          <path d={`M${from.join(' ')}L${at.join(' ')}`} stroke="var(--plant-fruit-stem)" />
          <ellipse cx={at[0]} cy={at[1]} rx={4.2} ry={5.4} fill="var(--plant-fruit)" />
        </g>
      ))}
    </>
  )
}

const Branches = ({ list }: { list: Branch[] }) => list.map((branch, index) => <BranchDrawing key={index} branch={branch} />)

/** Os ramos do canto e o jardim, presos à página inteira (ver "decoration" na LibraryDataScreen). */
export const CommonplacePlants = memo(function CommonplacePlants() {
  return (
    <>
      <svg className={styles.corner} viewBox="0 0 560 236" aria-hidden="true">
        <g opacity={0.75}><Branches list={CORNER.back} /></g>
        <Branches list={CORNER.front} />
      </svg>
      <svg className={styles.garden} viewBox="0 0 1356 250" aria-hidden="true">
        <g opacity={0.7}><Branches list={GARDEN.back} /></g>
        <Branches list={GARDEN.front} />
      </svg>
    </>
  )
})

// Textura de carimbo: onde a forma é mais opaca, mais grãos. O ruído (n) somado à opacidade
// decide quais pontos aparecem; o resultado recebe a cor.
function GrainFilter({ id, color }: { id: string; color: string }) {
  return (
    <filter id={id} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={4} />
      <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="n" />
      <feComposite in="SourceAlpha" in2="n" operator="arithmetic" k1={0} k2={6} k3={6} k4={-4.6} result="m" />
      <feFlood style={{ floodColor: color }} />
      <feComposite in2="m" operator="in" />
      <feComposite in2="SourceAlpha" operator="in" />
    </filter>
  )
}

const CAT =
  'M78 194C66 176 72 146 96 131C117 118 146 119 163 134C166 136 168 137 170 137C170 128 172 119 176 114C178 111.5 181 112 183 114C188 119 192 125 195 131C201 130 207 131 212 133C217 129 223 125 229 123C232 122 234 124 234 127C235 135 233 144 230 151C236 164 234 180 222 188C217 192 211 194 204 194Z'
const POT_SHAPE = 'M20 194H60C62 210 58 226 52 233H28C22 226 18 210 20 194Z'
const CUP = 'M243 205H281C282 221 274 233 262 233C250 233 242 221 243 205Z'

/** O gato dormindo em cima dos livros, entre o vaso e o café. */
export const SleepingCat = memo(function SleepingCat() {
  const base = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (name: string) => `${base}-${name}`
  const url = (name: string) => `url(#${id(name)})`
  return (
    <svg className={styles.cat} viewBox="0 0 300 268" aria-hidden="true">
      <defs>
        <GrainFilter id={id('light')} color="var(--cat-fur-light)" />
        <GrainFilter id={id('dark')} color="var(--cat-fur-dark)" />
        <GrainFilter id={id('gold')} color="var(--color-gold)" />
        <GrainFilter id={id('steam')} color="var(--cat-steam)" />
        <radialGradient id={id('back')} gradientUnits="userSpaceOnUse" cx="112" cy="112" r="58">
          <stop offset="0" stopOpacity={0.5} />
          <stop offset="1" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={id('cheek')} gradientUnits="userSpaceOnUse" cx="172" cy="172" r="40">
          <stop offset="0" stopOpacity={0.6} />
          <stop offset="1" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={id('side')} x1="0" x2="1">
          <stop offset="0" stopOpacity={0} />
          <stop offset="1" stopOpacity={0.42} />
        </linearGradient>
        <linearGradient id={id('rise')} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopOpacity={0.62} />
          <stop offset="1" stopOpacity={0.3} />
        </linearGradient>
      </defs>

      {/* A prateleira e o vaso */}
      <path d="M8 235.5H292" stroke="var(--color-gold)" strokeWidth={3} strokeLinecap="round" />
      <g transform="translate(-9 0)">
        <Branches list={POT} />
        <path d={POT_SHAPE} fill="var(--cat-pot)" />
        <path d={POT_SHAPE} fill={url('side')} filter={url('gold')} />
      </g>

      {/* Os livros: o azul embaixo, o dourado em cima */}
      <path d="M76 213H226Q229 213 229 216V230Q229 233 226 233H76Q69 223 76 213Z" fill="var(--cat-book-blue)" />
      <path d="M84 216.5H229V229.5H84Q80 223 84 216.5Z" fill="var(--cat-pages)" />
      <path d="M96 221H229M110 225H229" stroke="var(--cat-page-lines)" strokeWidth={0.9} />
      <path d="M214 194H84Q81 194 81 197V210Q81 213 84 213H214Q221 203.5 214 194Z" fill="var(--cat-book-gold)" />
      <path d="M206 197.3H81V209.7H206Q210 203.5 206 197.3Z" fill="var(--cat-pages)" />
      <path d="M81 201.5H196M81 205.5H180" stroke="var(--cat-page-lines)" strokeWidth={0.9} />

      {/* O gato: uma forma só, com a textura por cima; o rabo cai na frente da prateleira */}
      <path d={CAT} fill="var(--cat-fur)" />
      <path d={CAT} fill={url('back')} filter={url('light')} />
      <path d={CAT} fill={url('cheek')} filter={url('dark')} />
      <path
        className={styles.tail}
        d="M90 184C72 187 67 201 68 218C69 233 70 241 64 248C60 252 55 252 53 248"
        fill="none"
        stroke="var(--cat-fur)"
        strokeWidth={12}
        strokeLinecap="round"
      />
      <path d="M181 186C178 194 178 201 181 205C184 209 190 208 192 204C194 199 194 193 194 188Z" fill="var(--cat-fur)" />
      <path
        d="M177 122C178 120 180 120 181 122L187 131C183 132 180 133 177 135ZM228 129C229 128 230 129 230 130C230 135 229 140 227 144C224 140 221 138 218 136Z"
        fill="var(--cat-ear)"
        opacity={0.75}
      />
      <g fill="none" stroke="var(--cat-face)" strokeWidth={1.9} strokeLinecap="round">
        <path d="M182 161Q187.5 166.5 193.5 163" />
        <path d="M208 166Q214 170.5 219 167" />
        <path d="M199.5 173.5Q198 178 194 176M199.5 173.5Q200.5 178.5 205 177.5" strokeWidth={1.2} />
      </g>
      <path d="M197.5 169.5L203 170.5L199.5 173.5Z" fill="var(--cat-nose)" />
      <path
        d="M180 171L168 168M180 175L168 176M219 176L231 176M218 180L229 183"
        stroke="var(--cat-whiskers)"
        strokeWidth={0.9}
        strokeLinecap="round"
      />

      {/* O café */}
      <path d={CUP} fill="var(--cat-cup)" />
      <path d={CUP} fill={url('side')} filter={url('dark')} />
      <path
        d="M280 210C290 207 293 214 288 219C285 222 281 223 277 223"
        fill="none"
        stroke="var(--cat-cup)"
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      <path
        className={styles.steam}
        d="M262 200C254 186 249 176 254 160C257 150 264 142 266 128C274 142 270 154 268 164C266 176 272 186 262 200Z"
        fill={url('rise')}
        filter={url('steam')}
      />
    </svg>
  )
})
