import type { CoverArt, CoverBottom, CoverDesign, CoverFrame, CoverTop } from '../../../shared/book'
import { coverPiece, type CoverPiece } from './coverPieces'

// Os desenhos dos enfeites da capa (ajuste 22). Ela escolheu cada um em dois provadores
// (2026-12-20 e 21; os do ajuste 37, em 26), a partir de prints de capas com dourado: o desenho do meio, a moldura,
// o enfeite de cima e o de baixo. O dragão, a rosa, a borboleta, a moldura Celeste, o arco
// antigo, a lua pequena de cima e a pena pequena de baixo ficaram de fora.
//
// Cada função devolve o SVG em texto, nas unidades da capa (136 × 200, dentro do viewBox
// 150 × 236 do BookCover). Em texto porque vários desenhos são feitos com contas (raios,
// pontos espalhados, fios de contas): fica bem mais curto que em JSX. O texto só tem números
// e as cores da capa, nunca nada digitado pela pessoa.
//
// As cores vêm de quem desenha a capa: o metal (dourado, ou prata no livro arquivado) é um
// degradê "url(#…)"; "background" é a cor da capa, usada para os cortes dentro do metal.

export interface OrnamentColors {
  background: string // a cor da capa (cortes, nervuras e o fundo do planeta)
  ink: string // filetes finos (os mesmos do título)
  title: string // brilhos, pontos e detalhes claros (a cor do título)
  metal: string // "url(#…)": o degradê de metal
  foil: string // "url(#…)": o degradê de metal dos desenhos em arquivo (cover-art/)
  line: string // a linha fina de metal (GOLD.line ou SILVER.line)
}

/** Os nomes que aparecem em Editar informações, na ordem em que ela escolheu. */
export const COVER_ART_NAMES: Record<CoverArt, string> = {
  bottle: 'Garrafa com notas',
  melody: 'Melodia',
  lantern: 'Lanterna',
  crown: 'Coroa',
  'royal-crown': 'Coroa real',
  'queen-crown': 'Coroa com arcos',
  'imperial-crown': 'Coroa de rainha',
  tiara: 'Tiara',
  'jewel-tiara': 'Tiara de joias',
  'laurel-crown': 'Coroa de folhas',
  'flower-crown': 'Coroa de flores',
  'branch-heart': 'Coração de ramos',
  locket: 'Pingente',
  'jewel-locket': 'Pingente de pérolas',
  'root-drop': 'Gota com raízes',
  compass: 'Bússola',
  lilies: 'Lírios',
  'guide-star': 'Estrela-guia',
  rain: 'Chuva',
  'star-shower': 'Chuva de estrelas',
  constellation: 'Constelação',
  planet: 'Planeta',
  moon: 'Lua e estrelas',
  sun: 'Sol',
  quill: 'Pena',
  key: 'Chave',
  none: 'Nenhum'
}

export const COVER_FRAME_NAMES: Record<CoverFrame, string> = {
  double: 'Dupla',
  single: 'Simples',
  corners: 'Cantoneiras',
  'double-diamonds': 'Dupla com losangos',
  lace: 'Rendada',
  'deco-corners': 'Art déco',
  'four-sparkles': 'Brilhos',
  'beaded-medallion': 'Medalhão',
  'corner-mandalas': 'Mandalas',
  'flower-wreath': 'Guirlanda',
  dahlias: 'Dálias',
  sea: 'Mar',
  'art-deco': 'Art déco antiga',
  sparkles: 'Brilhos antiga',
  medallion: 'Medalhão antigo',
  none: 'Sem moldura'
}

export const COVER_TOP_NAMES: Record<CoverTop, string> = {
  laurel: 'Ramo de louro',
  fillets: 'Losango e filetes',
  arabesque: 'Arabesco',
  sunrise: 'Sol nascendo',
  none: 'Nada'
}

export const COVER_BOTTOM_NAMES: Record<CoverBottom, string> = {
  star: 'Estrela',
  'three-stars': 'Três estrelas',
  arabesque: 'Arabesco',
  garland: 'Guirlanda',
  leaves: 'Folhas',
  none: 'Nada'
}

/** Quanto o enfeite de baixo desce quando há desenho, para dar lugar ao título. */
const BOTTOM_SHIFT_WITH_ART = 8

// --- Ferramentas de desenho ------------------------------------------------------------

/** Arredonda para 2 casas: o SVG fica menor e sem "0.30000000000000004". */
const n = (value: number): number => Math.round(value * 100) / 100

/** Estrela de quatro pontas (o brilho do design), centrada em x, y. */
function sparkle(x: number, y: number, r: number): string {
  return `M${n(x)} ${n(y - r)} Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)} Q${n(x)} ${n(y)} ${n(x)} ${n(y + r)} Q${n(x)} ${n(y)} ${n(x - r)} ${n(y)} Q${n(x)} ${n(y)} ${n(x)} ${n(y - r)} Z`
}

function diamond(x: number, y: number, r: number): string {
  return `M${n(x)} ${n(y - r)} L${n(x + r)} ${n(y)} L${n(x)} ${n(y + r)} L${n(x - r)} ${n(y)} Z`
}

function leaf(x: number, y: number, angle: number, color: string): string {
  return `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="1.4" transform="rotate(${angle} ${x} ${y})" fill="${color}"/>`
}

/** O ponto a "r" do centro, no ângulo dado (graus), como "x y". */
function polar(cx: number, cy: number, r: number, degrees: number): string {
  const angle = (degrees * Math.PI) / 180
  return `${n(cx + r * Math.cos(angle))} ${n(cy + r * Math.sin(angle))}`
}

/** Números "aleatórios" sempre iguais para a mesma semente: o desenho não muda a cada vez. */
function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return (state - 1) / 2147483646
  }
}

/** Espelha um desenho da metade esquerda para a direita (o eixo é x = 72). */
const mirrorX = (svg: string): string => `<g transform="translate(144 0) scale(-1 1)">${svg}</g>`
/** Espelha de cima para baixo (o eixo é y = 100). */
const mirrorY = (svg: string): string => `<g transform="translate(0 200) scale(1 -1)">${svg}</g>`

/** Sino do lírio-do-vale, com a boca recortada. */
function bell(x: number, y: number, s: number): string {
  return `M${n(x - 3 * s)} ${y} C${n(x - 3 * s)} ${n(y - 4 * s)} ${n(x + 3 * s)} ${n(y - 4 * s)} ${n(x + 3 * s)} ${y} L${n(x + 3.7 * s)} ${n(y + 1.5 * s)} L${n(x + 1.6 * s)} ${n(y + 0.7 * s)} L${x} ${n(y + 1.7 * s)} L${n(x - 1.6 * s)} ${n(y + 0.7 * s)} L${n(x - 3.7 * s)} ${n(y + 1.5 * s)} Z`
}

/** Gota (a ponta dos fios da chuva). */
function drop(x: number, y: number, s: number): string {
  return `M${x} ${n(y - 2.2 * s)} C${n(x + 1.6 * s)} ${n(y - 0.2 * s)} ${n(x + 1.2 * s)} ${n(y + 1.2 * s)} ${x} ${n(y + 1.2 * s)} C${n(x - 1.2 * s)} ${n(y + 1.2 * s)} ${n(x - 1.6 * s)} ${n(y - 0.2 * s)} ${x} ${n(y - 2.2 * s)} Z`
}

// --- Desenho do meio ---------------------------------------------------------------------
// Desenhados numa caixa de 60 × 60 que a capa põe centrada em (72, 70), ampliada 1,2 vez
// (dentro do Medalhão, um pouco menor, para caber no oval). A chuva é a exceção: os fios
// descem da moldura, então ela já vem nas unidades da capa.

/** Tamanho e altura do centro do desenho: algumas molduras pedem um desenho menor ou mais alto. */
function artPlace(frame: CoverFrame): { scale: number; centerY: number } {
  switch (frame) {
    case 'medallion':
      return { scale: 0.98, centerY: 70 }
    case 'beaded-medallion':
      return { scale: 0.8, centerY: 69 }
    case 'flower-wreath':
      return { scale: 0.96, centerY: 63 }
    case 'sea':
      return { scale: 0.88, centerY: 46 }
    default:
      return { scale: 1.2, centerY: 70 }
  }
}

function inBox(svg: string, scale: number, centerY: number): string {
  return `<g transform="translate(${n(72 - 30 * scale)} ${n(centerY - 30 * scale)}) scale(${n(scale)})">${svg}</g>`
}

/**
 * O que a capa mostra de verdade. As Dálias e o Mar são quase uma cena: as Dálias tomam o
 * lugar do desenho e dos enfeites, e o Mar, o do enfeite de baixo. Com desenho, o Mar e a
 * Guirlanda também não deixam lugar em cima. A escolha dela continua guardada no livro e
 * volta quando a moldura muda.
 */
export function visibleDesign(cover: CoverDesign): CoverDesign {
  const { frame } = cover
  if (frame === 'dahlias') return { art: 'none', frame, top: 'none', bottom: 'none' }
  const crowded = cover.art !== 'none' && (frame === 'sea' || frame === 'flower-wreath')
  return {
    ...cover,
    top: crowded ? 'none' : cover.top,
    // Duas guirlandas uma sobre a outra não cabem.
    bottom: frame === 'sea' || (frame === 'flower-wreath' && cover.bottom === 'garland') ? 'none' : cover.bottom
  }
}

function lilies(c: OrnamentColors): string {
  return `<path d="M29 58 C17 49 15 32 21 17 C25 31 27 45 29 58 Z" fill="${c.metal}"/><path d="M28.6 55 C24 45 22 32 21.6 21" stroke="${c.background}" stroke-width="0.6" fill="none"/>
<path d="M31 58 C42 51 46 38 43 25 C39 36 35 47 31 58 Z" fill="${c.metal}"/><path d="M31.6 55 C36 47 40 37 42.6 28" stroke="${c.background}" stroke-width="0.6" fill="none"/>
<path d="M30 57 C29 42 27 26 33 17 C37 11 45 10 51 14" fill="none" stroke="${c.metal}" stroke-width="1"/>
<path d="M36.7 13.4 Q37.6 17 36.2 19.4 M41.25 11.75 Q42.4 15 42 17.9 M47.2 12.2 Q48.6 14.4 48.3 16.4 M51 14 Q52.2 14.8 52.2 15.8" fill="none" stroke="${c.metal}" stroke-width="0.7"/>
<path d="${bell(36.2, 22.4, 1)} ${bell(42, 20.6, 0.9)} ${bell(48.3, 18.6, 0.78)}" fill="${c.metal}"/><ellipse cx="52.4" cy="17.4" rx="1.3" ry="1.8" fill="${c.metal}"/>
<path d="${sparkle(16, 10, 3.4)} ${sparkle(9, 27, 1.7)}" fill="${c.title}"/><circle cx="23" cy="6" r="0.9" fill="${c.title}"/>`
}

function guideStar(c: OrnamentColors): string {
  // Oito pontas (as do norte e do sul mais compridas), cada uma em duas metades, uma de
  // metal e outra clara, como uma rosa dos ventos; atrás, raios finos e pó de estrelas.
  const lengths = [25, 11, 19, 11, 28, 11, 19, 11]
  let metalHalves = ''
  let lightHalves = ''
  lengths.forEach((length, index) => {
    const angle = -90 + index * 45
    const tip = polar(30, 30, length, angle)
    metalHalves += `M30 30 L${tip} L${polar(30, 30, 2.6, angle + 22.5)} Z `
    lightHalves += `M30 30 L${tip} L${polar(30, 30, 2.6, angle - 22.5)} Z `
  })
  let rays = ''
  for (let k = 0; k < 32; k++) {
    const angle = (k * 360) / 32 + 5.6
    rays += `M${polar(30, 30, 9, angle)} L${polar(30, 30, k % 2 ? 14 : 17, angle)} `
  }
  const random = seeded(7)
  let dust = ''
  for (let k = 0; k < 28; k++) {
    const angle = random() * 360
    const [x, y] = polar(30, 30, 17 + random() * 9, angle).split(' ')
    dust += `<circle cx="${x}" cy="${y}" r="${n(0.35 + random() * 0.55)}"/>`
  }
  return `<path d="${rays}" stroke="${c.title}" stroke-width="0.35" opacity="0.7"/><g fill="${c.title}" opacity="0.85">${dust}</g>
<path d="${metalHalves}" fill="${c.metal}"/><path d="${lightHalves}" fill="${c.title}"/><path d="${sparkle(50, 8, 2.6)} ${sparkle(9, 49, 2)}" fill="${c.title}"/>`
}

/** Fios de contas pendurados no alto da moldura, terminando em gotas (do caderno preto dos prints). */
function rain(c: OrnamentColors, reach: number): string {
  const lengths = [64, 48, 80, 56, 38, 72, 60, 84, 52, 42, 76, 50, 68, 58, 40, 62].map((length) => length * reach)
  let threads = ''
  let beads = ''
  let rings = ''
  let drops = ''
  lengths.forEach((length, index) => {
    const x = 27 + index * 6
    const end = 17 + length
    threads += `M${x} 17 V${n(end - 3)} `
    for (let y = 22, k = 0; y < end - 4; y += 5, k++) {
      if ((k + index) % 3 === 2) rings += `<circle cx="${x}" cy="${y}" r="0.95"/>`
      else beads += `<circle cx="${x}" cy="${y}" r="${(k + index) % 2 ? 0.55 : 0.8}"/>`
    }
    drops += `${drop(x, n(end), 1.35)} `
  })
  // Duas guirlandas de contas no alto, de onde os fios descem.
  let garland = ''
  for (const [start, end] of [
    [24, 72],
    [72, 120]
  ] as const) {
    for (let k = 1; k < 8; k++) {
      const t = k / 8
      const x = (1 - t) * (1 - t) * start + 2 * (1 - t) * t * ((start + end) / 2) + t * t * end
      const y = (1 - t) * (1 - t) * 17 + 2 * (1 - t) * t * 31 + t * t * 17
      garland += `<circle cx="${n(x)}" cy="${n(y)}" r="${k % 2 ? 0.9 : 0.55}"/>`
    }
  }
  return `<path d="${threads}" stroke="${c.ink}" stroke-width="0.35" opacity="0.55"/><path d="M24 17 Q48 31 72 17 Q96 31 120 17" fill="none" stroke="${c.ink}" stroke-width="0.45" opacity="0.7"/>
<g fill="${c.title}">${beads}${garland}</g><g fill="none" stroke="${c.title}" stroke-width="0.4">${rings}</g><path d="${drops}" fill="${c.metal}"/>`
}

function starShower(c: OrnamentColors): string {
  // Quatro estrelas cadentes descendo para a direita, cada uma com três rastros.
  const stars = [
    [44, 17, 5.4, 30],
    [22, 35, 4, 22],
    [50, 45, 3.2, 17],
    [34, 54, 2, 10]
  ] as const
  const dx = Math.cos((215 * Math.PI) / 180)
  const dy = Math.sin((215 * Math.PI) / 180)
  let trails = ''
  let sideTrails = ''
  for (const [x, y, r, length] of stars) {
    trails += `M${n(x + dx * r * 0.9)} ${n(y + dy * r * 0.9)} L${n(x + dx * length)} ${n(y + dy * length)} `
    for (const side of [-1, 1]) {
      const ox = -dy * side * r * 0.32
      const oy = dx * side * r * 0.32
      sideTrails += `M${n(x + ox + dx * r * 0.7)} ${n(y + oy + dy * r * 0.7)} L${n(x + ox + dx * length * 0.7)} ${n(y + oy + dy * length * 0.7)} `
    }
  }
  const random = seeded(5)
  let dust = ''
  for (let k = 0; k < 14; k++) {
    dust += `<circle cx="${n(4 + random() * 52)}" cy="${n(4 + random() * 52)}" r="${n(0.3 + random() * 0.45)}"/>`
  }
  return `<g fill="${c.title}" opacity="0.8">${dust}</g><path d="${trails}" stroke="${c.title}" stroke-width="1" stroke-linecap="round"/><path d="${sideTrails}" stroke="${c.title}" stroke-width="0.55" stroke-linecap="round" opacity="0.65"/>
<path d="${stars.map(([x, y, r]) => sparkle(x, y, r)).join(' ')}" fill="${c.metal}"/>`
}

function constellation(c: OrnamentColors): string {
  const stars = [
    [8, 42, 2.8],
    [17, 31, 3.8],
    [28, 35, 2.6],
    [35, 22, 5],
    [48, 14, 3.6],
    [45, 36, 3.1],
    [54, 46, 2.6]
  ] as const
  const links = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [3, 5],
    [5, 6]
  ] as const
  const lines = links
    .map(([from, to]) => {
      const a = stars[from]
      const b = stars[to]
      return `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`
    })
    .join(' ')
  const random = seeded(11)
  let dust = ''
  for (let k = 0; k < 16; k++) {
    dust += `<circle cx="${n(4 + random() * 52)}" cy="${n(4 + random() * 52)}" r="${n(0.3 + random() * 0.4)}"/>`
  }
  return `<circle cx="30" cy="30" r="27" fill="none" stroke="${c.ink}" stroke-width="0.4" stroke-dasharray="1 2" opacity="0.7"/><circle cx="30" cy="30" r="21" fill="none" stroke="${c.ink}" stroke-width="0.35" opacity="0.45"/>
<g fill="${c.title}" opacity="0.8">${dust}</g><path d="${lines}" stroke="${c.title}" stroke-width="0.65"/>
<path d="${stars.map(([x, y, r]) => sparkle(x, y, r)).join(' ')}" fill="${c.metal}"/>`
}

function planet(c: OrnamentColors): string {
  // O anel passa por trás do planeta em cima e pela frente embaixo.
  return `<g transform="rotate(-24 30 30)"><path d="M5 30 A25 7.5 0 0 1 55 30" fill="none" stroke="${c.metal}" stroke-width="1.3"/></g>
<circle cx="30" cy="30" r="15" fill="${c.background}" stroke="${c.metal}" stroke-width="1.4"/>
<path d="M17 36 C24 33.4 36 33.4 43 36 M19 22.6 C26 20.6 34 20.6 41 22.6" fill="none" stroke="${c.title}" stroke-width="0.5" opacity="0.55"/>
<g transform="rotate(-24 30 30)"><path d="M55 30 A25 7.5 0 0 1 5 30" fill="none" stroke="${c.metal}" stroke-width="1.4"/></g>
<circle cx="50" cy="11" r="2.2" fill="${c.metal}"/><path d="${sparkle(9, 12, 2.4)} ${sparkle(52, 50, 1.8)}" fill="${c.title}"/><circle cx="12" cy="50" r="0.8" fill="${c.title}"/>`
}

function moon(c: OrnamentColors): string {
  return `<g transform="rotate(-28 30 30)"><path d="M30 8 A22 22 0 0 0 30 52 A26 26 0 0 1 30 8 Z" fill="${c.metal}"/></g>
<path d="${sparkle(41, 22, 3.8)} ${sparkle(47, 37, 2.4)} ${sparkle(36, 47, 1.5)} ${sparkle(12, 10, 1.8)}" fill="${c.title}"/><g fill="${c.title}"><circle cx="51" cy="14" r="0.8"/><circle cx="52" cy="50" r="0.7"/><circle cx="34" cy="31" r="0.6"/></g>`
}

function sun(c: OrnamentColors): string {
  let rays = ''
  let thin = ''
  for (let k = 0; k < 12; k++) {
    const angle = k * 30 - 90
    rays += `M${polar(30, 30, 12.5, angle - 7)} L${polar(30, 30, k % 2 ? 20 : 26, angle)} L${polar(30, 30, 12.5, angle + 7)} Z `
    thin += `M${polar(30, 30, 13, angle + 15)} L${polar(30, 30, 19, angle + 15)} `
  }
  return `<path d="${thin}" stroke="${c.title}" stroke-width="0.5"/><path d="${rays}" fill="${c.metal}"/><circle cx="30" cy="30" r="11" fill="none" stroke="${c.metal}" stroke-width="0.8"/><circle cx="30" cy="30" r="8.5" fill="${c.metal}"/>
<path d="${sparkle(52, 8, 2)} ${sparkle(8, 52, 2)}" fill="${c.title}"/>`
}

function quill(c: OrnamentColors): string {
  // As farpas são linhas na cor da capa por cima da pena: parecem gravadas no metal.
  const along = [0.555, -0.832] as const // a direção da haste
  const leftBarb = [-0.555, -0.79] as const
  const rightBarb = [0.943, 0.208] as const
  let barbs = ''
  for (const t of [0.3, 0.42, 0.54, 0.66, 0.78]) {
    const x = 13 + 34 * t
    const y = 58.5 - 51 * t
    barbs += `M${n(x)} ${n(y)} L${n(x + leftBarb[0] * 12)} ${n(y + leftBarb[1] * 12)} `
    const bx = x - along[0] * 2
    const by = y - along[1] * 2
    barbs += `M${n(bx)} ${n(by)} L${n(bx + rightBarb[0] * 12)} ${n(by + rightBarb[1] * 12)} `
  }
  return `<path d="M15.5 53 C16 37 29 17 49 5 C47.4 23 36.4 41 18.6 54.6 Z" fill="${c.metal}"/><path d="${barbs}" stroke="${c.background}" stroke-width="0.45"/>
<path d="M19.6 47.6 L24 43.6 M39.6 29.4 L45 28.8" stroke="${c.background}" stroke-width="1.2"/><path d="M14.6 56.6 L46.4 8.4" stroke="${c.background}" stroke-width="0.9"/>
<path d="M12.6 59 L17.4 51.6" stroke="${c.metal}" stroke-width="1.3" stroke-linecap="round"/><circle cx="10.6" cy="60" r="0.9" fill="${c.title}"/><circle cx="8" cy="57.6" r="0.6" fill="${c.title}"/>
<path d="${sparkle(52, 40, 2.2)} ${sparkle(10, 14, 1.8)}" fill="${c.title}"/>`
}

function key(c: OrnamentColors): string {
  // A haste é um retângulo, não uma linha: um degradê numa linha reta não aparece.
  return `<circle cx="30" cy="13" r="8" fill="none" stroke="${c.metal}" stroke-width="2"/><g fill="none" stroke="${c.metal}" stroke-width="0.8"><circle cx="30" cy="10.4" r="2"/><circle cx="27.6" cy="14.6" r="2"/><circle cx="32.4" cy="14.6" r="2"/></g>
<rect x="28.7" y="20.6" width="2.6" height="33" fill="${c.metal}"/><rect x="26.4" y="23.4" width="7.2" height="2" rx="1" fill="${c.metal}"/><rect x="26.8" y="27" width="6.4" height="1.4" rx="0.7" fill="${c.metal}"/>
<path d="M31 42 H39 V45 H36 V47.4 H39 V50.6 H31 Z" fill="${c.metal}"/><circle cx="30" cy="54.6" r="1.7" fill="${c.metal}"/>
<path d="${sparkle(46, 12, 2.6)} ${sparkle(14, 36, 1.8)} ${sparkle(46, 56, 1.6)}" fill="${c.title}"/>`
}

const ARTS: Record<Exclude<CoverArt, 'none' | 'rain' | CoverPiece>, (c: OrnamentColors) => string> = {
  lilies,
  'guide-star': guideStar,
  'star-shower': starShower,
  constellation,
  planet,
  moon,
  sun,
  quill,
  key
}

/** O desenho do meio, já no lugar. "Nenhum" = texto vazio. */
export function coverArtSvg(art: CoverArt, colors: OrnamentColors, frame: CoverFrame): string {
  if (art === 'none') return ''
  const { scale, centerY } = artPlace(frame)
  // Com o desenho mais alto (Mar e Guirlanda), os fios da chuva param mais cedo.
  if (art === 'rain') return rain(colors, centerY < 60 ? 0.6 : 1)
  if (art in ARTS) return inBox(ARTS[art as keyof typeof ARTS](colors), scale, centerY)
  // Os desenhos em arquivo enchem mais a caixa: um pouco menores, ficam do mesmo tamanho.
  return inBox(coverPiece(art as CoverPiece, colors), scale * 0.93, centerY - 1)
}

// --- Molduras ----------------------------------------------------------------------------

function doubleFrame(c: OrnamentColors): string {
  return `<rect x="18" y="12" width="108" height="176" rx="2" fill="none" stroke="${c.metal}" stroke-width="1.4"/><rect x="22" y="16" width="100" height="168" fill="none" stroke="${c.line}" stroke-width="0.5"/>`
}

function singleFrame(c: OrnamentColors): string {
  return `<rect x="18" y="12" width="108" height="176" rx="2" fill="none" stroke="${c.metal}" stroke-width="1.4"/>`
}

function corners(c: OrnamentColors): string {
  return `<path d="M18 32 V12 H38 M106 12 H126 V32 M18 168 V188 H38 M106 188 H126 V168" fill="none" stroke="${c.metal}" stroke-width="1.4"/><path d="M22 26 V16 H32 M112 16 H122 V26 M22 174 V184 H32 M112 184 H122 V174" fill="none" stroke="${c.line}" stroke-width="0.6"/>
<path d="${diamond(27, 21, 1.6)} ${diamond(117, 21, 1.6)} ${diamond(27, 179, 1.6)} ${diamond(117, 179, 1.6)}" fill="${c.metal}"/>`
}

function doubleWithDiamonds(c: OrnamentColors): string {
  return `${doubleFrame(c)}<path d="${diamond(18, 100, 3.4)} ${diamond(126, 100, 3.4)} ${diamond(72, 188, 3.4)}" fill="${c.metal}"/>
<g fill="${c.metal}"><circle cx="18" cy="12" r="1.8"/><circle cx="126" cy="12" r="1.8"/><circle cx="18" cy="188" r="1.8"/><circle cx="126" cy="188" r="1.8"/></g>`
}

/** Cantos com volutas e folhinhas, como nos livros de tecido dos prints. */
function lace(c: OrnamentColors): string {
  const corner = `<path d="M21 48 V23 C21 18 23.5 15 28.5 15 H52" fill="none" stroke="${c.metal}" stroke-width="1"/>
<path d="M25.4 37 C24.6 26 28 22 33 22.6 C36.6 23 37 27.4 34 28.2 C32 28.6 31 26.6 32.4 25.6" fill="none" stroke="${c.metal}" stroke-width="0.9" stroke-linecap="round"/>
<path d="M38 19 C44 18.4 47.4 20.6 46.6 23.6 C46 25.6 43.4 25.6 43.4 23.8" fill="none" stroke="${c.metal}" stroke-width="0.9" stroke-linecap="round"/>
<path d="M24.4 42 C22.8 46 24.6 49.4 27.6 48.4 M55 15 C57.4 13.2 60 14.4 59.4 16.4" fill="none" stroke="${c.metal}" stroke-width="0.8" stroke-linecap="round"/>
${leaf(25.6, 31, -78, c.metal)}${leaf(35.6, 17.4, -8, c.metal)}${leaf(29.4, 19.6, -40, c.metal)}<circle cx="21" cy="52" r="1" fill="${c.metal}"/><circle cx="62.6" cy="15" r="1" fill="${c.metal}"/>`
  const topCorners = corner + mirrorX(corner)
  const side = `<path d="M21 60 V90 M21 110 V140" stroke="${c.line}" stroke-width="0.6"/><path d="${diamond(21, 100, 3.2)}" fill="${c.metal}"/><circle cx="21" cy="94.4" r="0.9" fill="${c.metal}"/><circle cx="21" cy="105.6" r="0.9" fill="${c.metal}"/>`
  return `${topCorners}${mirrorY(topCorners)}${side}${mirrorX(side)}<path d="M66 15 H78 M66 185 H78" stroke="${c.line}" stroke-width="0.6"/><path d="${diamond(72, 15, 2.2)} ${diamond(72, 185, 2.2)}" fill="${c.metal}"/>`
}

/** Moldura com triângulos nas laterais, leques nos cantos de baixo e meio sol no alto. */
function artDeco(c: OrnamentColors): string {
  let triangles = ''
  for (let y = 30; y <= 170; y += 20) {
    triangles += `M16.8 ${y - 3} L21 ${y} L16.8 ${y + 3} Z M127.2 ${y - 3} L123 ${y} L127.2 ${y + 3} Z `
  }
  let fan = ''
  for (let k = 0; k < 6; k++) fan += `M22 184 L${polar(22, 184, 24, -90 + k * 18)} `
  fan += 'M22 168 H29 V175 H36 V184 M22 160 H36 V170 H45 V184'
  const fanSvg = `<path d="${fan}" fill="none" stroke="${c.metal}" stroke-width="0.6"/>`
  let sunRays = ''
  for (let k = 0; k < 9; k++) {
    sunRays += `M${polar(72, 16, 4.6, k * 22.5)} L${polar(72, 16, k % 2 ? 8.4 : 11, k * 22.5)} `
  }
  return `<rect x="16" y="10" width="112" height="180" fill="none" stroke="${c.metal}" stroke-width="1.2"/><path d="M24 16 H120 L122 18 V182 L120 184 H24 L22 182 V18 Z" fill="none" stroke="${c.line}" stroke-width="0.6"/>
<path d="${triangles}" fill="${c.metal}"/>${fanSvg}${mirrorX(fanSvg)}<path d="${sunRays}" stroke="${c.metal}" stroke-width="0.6"/><path d="M67.4 16 A4.6 4.6 0 0 0 76.6 16 Z" fill="${c.metal}"/>`
}

/** Moldura de cantos arredondados com estrelas cortando a linha e órbitas nos cantos. */
function sparkles(c: OrnamentColors): string {
  const big = [
    [72, 12, 6],
    [72, 188, 6],
    [18, 100, 5],
    [126, 100, 5]
  ] as const
  // Um círculo da cor da capa atrás de cada estrela "corta" a linha da moldura.
  const gaps = big.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${n(r * 0.75)}" fill="${c.background}"/>`).join('')
  let dots = ''
  for (const y of [44, 48, 52, 148, 152, 156]) {
    dots += `<circle cx="22.4" cy="${y}" r="0.75"/><circle cx="121.6" cy="${y}" r="0.75"/>`
  }
  return `<rect x="18" y="12" width="108" height="176" rx="7" fill="none" stroke="${c.metal}" stroke-width="1"/>${gaps}
<path d="${big.map(([x, y, r]) => sparkle(x, y, r)).join(' ')}" fill="${c.title}"/>
<g fill="none" stroke="${c.ink}" stroke-width="0.5" opacity="0.8"><ellipse cx="106" cy="28" rx="12" ry="3.4" transform="rotate(-16 106 28)"/><ellipse cx="38" cy="172" rx="12" ry="3.4" transform="rotate(-16 38 172)"/></g>
<path d="${sparkle(108, 27.4, 4.2)} ${sparkle(117, 37, 2)} ${sparkle(36, 172.6, 4.2)} ${sparkle(27, 163, 2)} ${sparkle(29, 25, 2.4)} ${sparkle(115, 175, 2.4)}" fill="${c.title}"/><g fill="${c.title}">${dots}</g>`
}

/**
 * Moldura fina com um oval no meio: em volta do desenho quando há desenho; sem desenho,
 * maior, em volta do título.
 */
function medallion(c: OrnamentColors, hasArt: boolean): string {
  const cy = hasArt ? 70 : 98
  const ry = hasArt ? 36 : 40
  const rx = hasArt ? 35 : 44
  const top = cy - ry
  const bottom = cy + ry
  const curl = `<path d="M72 ${top} C66 ${top - 5} 60 ${top - 3} 60.6 ${top + 1} C61 ${n(top + 3.6)} 64.4 ${n(top + 3.6)} 64.4 ${n(top + 1.4)}" fill="none" stroke="${c.metal}" stroke-width="0.9" stroke-linecap="round"/>`
  return `<rect x="18" y="12" width="108" height="176" rx="2" fill="none" stroke="${c.metal}" stroke-width="1"/><path d="M22 26 V16 H32 M112 16 H122 V26 M22 174 V184 H32 M112 184 H122 V174" fill="none" stroke="${c.line}" stroke-width="0.6"/>
<ellipse cx="72" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${c.metal}" stroke-width="1.3"/><ellipse cx="72" cy="${cy}" rx="${n(rx - 3.5)}" ry="${n(ry - 3.5)}" fill="none" stroke="${c.line}" stroke-width="0.5"/>
${curl}${mirrorX(curl)}<path d="${diamond(72, top - 2.4, 3)} ${diamond(72, bottom, 2.4)}" fill="${c.metal}"/><circle cx="${72 - rx}" cy="${cy}" r="1.2" fill="${c.metal}"/><circle cx="${72 + rx}" cy="${cy}" r="1.2" fill="${c.metal}"/>`
}

/** A moldura. "Sem moldura" = texto vazio. */
export function coverFrameSvg(frame: CoverFrame, colors: OrnamentColors, hasArt: boolean): string {
  switch (frame) {
    case 'double':
      return doubleFrame(colors)
    case 'single':
      return singleFrame(colors)
    case 'corners':
      return corners(colors)
    case 'double-diamonds':
      return doubleWithDiamonds(colors)
    case 'lace':
      return lace(colors)
    case 'art-deco':
      return artDeco(colors)
    case 'sparkles':
      return sparkles(colors)
    case 'medallion':
      return medallion(colors, hasArt)
    case 'deco-corners':
    case 'four-sparkles':
    case 'corner-mandalas':
    case 'dahlias':
    case 'sea':
      return coverPiece(frame, colors)
    case 'beaded-medallion':
      // Sem desenho, o círculo de contas cresce e fica em volta do título.
      return `${singleFrame(colors)}<g transform="${hasArt ? '' : 'translate(-25.2 4.85) scale(1.35)'}">${coverPiece(frame, colors)}</g>`
    case 'flower-wreath':
      // Com desenho, a guirlanda inteira abraça a capa toda, sem moldura reta. Sem ele, é a
      // meia guirlanda embaixo do título.
      if (hasArt) return coverPiece('full-wreath', colors)
      return `${singleFrame(colors)}<g transform="translate(-3.32 44) scale(1.03)">${coverPiece(frame, colors)}</g>`
    case 'none':
      return ''
  }
}

// --- Enfeites de cima e de baixo -----------------------------------------------------------

/** O enfeite de cima, perto da moldura. "Nada" = texto vazio. */
export function coverTopSvg(top: CoverTop, c: OrnamentColors): string {
  switch (top) {
    case 'laurel': {
      const branch =
        `<path d="M72 37 Q58 35 52 22" fill="none" stroke="${c.ink}" stroke-width="0.8"/>` +
        leaf(66, 33.6, -25, c.ink) +
        leaf(59.6, 30.4, -45, c.ink) +
        leaf(54.6, 25, -70, c.ink) +
        leaf(63.5, 37.4, -5, c.ink) +
        leaf(57.6, 34.6, -28, c.ink)
      return `${branch}${mirrorX(branch)}<path d="${diamond(72, 37, 2.6)}" fill="${c.metal}"/>`
    }
    case 'fillets':
      // Filetes na cor da linha fina: um degradê numa linha reta não aparece.
      return `<path d="M44 27 H63 M81 27 H100" stroke="${c.line}" stroke-width="0.9"/><path d="${diamond(72, 27, 5)}" fill="${c.metal}"/><circle cx="44" cy="27" r="1.3" fill="${c.metal}"/><circle cx="100" cy="27" r="1.3" fill="${c.metal}"/>`
    case 'arabesque':
      return coverPiece('top-arabesque', c)
    case 'sunrise': {
      let rays = ''
      for (let k = 0; k < 7; k++) {
        const angle = 180 + (180 * (k + 0.5)) / 7
        rays += `M${polar(72, 33, 10, angle)} L${polar(72, 33, 15, angle)} `
      }
      return `<path d="M52 33 H92" stroke="${c.ink}" stroke-width="0.8"/><path d="M65 33 A7 7 0 0 1 79 33 Z" fill="${c.metal}"/><path d="${rays}" stroke="${c.metal}" stroke-width="1.1" stroke-linecap="round"/>`
    }
    case 'none':
      return ''
  }
}

/**
 * O enfeite de baixo, embaixo do título. "Nada" = texto vazio. Com desenho, ele desce para dar
 * lugar ao título; a guirlanda fica sempre no pé da capa. Na moldura Guirlanda, ele fica entre
 * o título e as flores (com desenho) ou logo embaixo delas (sem desenho).
 */
export function coverBottomSvg(
  bottom: CoverBottom,
  c: OrnamentColors,
  hasArt = false,
  frame: CoverFrame = 'none'
): string {
  if (bottom === 'garland') return coverPiece('bottom-garland', c)
  const svg = bottomSvg(bottom, c)
  if (svg === '') return ''
  const wreath = frame === 'flower-wreath'
  const shift = hasArt ? (wreath ? -6 : BOTTOM_SHIFT_WITH_ART) : wreath ? 11 : 0
  return shift === 0 ? svg : `<g transform="translate(0 ${shift})">${svg}</g>`
}

function bottomSvg(bottom: Exclude<CoverBottom, 'garland'>, c: OrnamentColors): string {
  switch (bottom) {
    case 'arabesque':
      return coverPiece('bottom-arabesque', c)
    case 'star':
      return `<path d="${sparkle(72, 164, 6)}" fill="${c.title}"/>`
    case 'three-stars':
      return `<path d="${sparkle(60, 165, 3.3)} ${sparkle(72, 164, 5.4)} ${sparkle(84, 165, 3.3)}" fill="${c.title}"/>`
    case 'leaves': {
      const half = `<path d="M72 167 C68 159 61 158 56 161 C60 166 66 168 72 167 Z" fill="${c.title}"/>`
      return `${half}${mirrorX(half)}<circle cx="72" cy="167" r="1.7" fill="${c.title}"/>`
    }
    case 'none':
      return ''
  }
}
