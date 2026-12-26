import type { OrnamentColors } from './coverOrnaments'

// Os enfeites da capa que são arquivos SVG (ajuste 37), na pasta cover-art. Cada arquivo abre
// sozinho num navegador ou editor de imagens, com as cores do Azul noite; aqui essas cores são
// trocadas pelas do livro. Um desenho novo = um arquivo na pasta, o nome aqui e em shared/book.ts.

export const COVER_PIECES = [
  // desenhos do meio (caixa de 60 × 60)
  'bottle',
  'melody',
  'lantern',
  'crown',
  'royal-crown',
  'queen-crown',
  'imperial-crown',
  'tiara',
  'jewel-tiara',
  'laurel-crown',
  'flower-crown',
  'branch-heart',
  'locket',
  'jewel-locket',
  'root-drop',
  'compass',
  // molduras e enfeites (nas unidades da capa, 136 × 200)
  'deco-corners',
  'four-sparkles',
  'beaded-medallion',
  'corner-mandalas',
  'flower-wreath',
  'full-wreath',
  'dahlias',
  'sea',
  'top-arabesque',
  'bottom-arabesque',
  'bottom-garland'
] as const
export type CoverPiece = (typeof COVER_PIECES)[number]

const FILES = import.meta.glob<string>('./cover-art/*.svg', { query: '?raw', import: 'default', eager: true })

/** O desenho de dentro do arquivo (o grupo "art"), sem o fundo e os degradês de quem o abre sozinho. */
function readPiece(name: CoverPiece): string {
  const file = FILES[`./cover-art/${name}.svg`] ?? ''
  const start = file.indexOf('<g id="art">')
  return start < 0 ? '' : file.slice(start + '<g id="art">'.length, file.lastIndexOf('</g>'))
}

/** O desenho com as cores do livro. */
export function coverPiece(name: CoverPiece, colors: OrnamentColors): string {
  return readPiece(name)
    .replaceAll('#2B3350', colors.background)
    .replaceAll('#E9E4F0', colors.ink)
    .replaceAll('#F2DFA6', colors.title)
    .replaceAll('#C9A55C', colors.line)
    .replaceAll('url(#metal)', colors.metal)
    .replaceAll('url(#foil)', colors.foil)
}
