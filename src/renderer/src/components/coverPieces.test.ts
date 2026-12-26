import { describe, expect, it } from 'vitest'
import { COVER_ARTS, COVER_BOTTOMS, COVER_FRAMES, COVER_TOPS, DEFAULT_COVER_DESIGN } from '../../../shared/book'
import {
  coverArtSvg,
  coverBottomSvg,
  coverFrameSvg,
  coverTopSvg,
  visibleDesign,
  type OrnamentColors
} from './coverOrnaments'
import { COVER_PIECES, coverPiece } from './coverPieces'

const colors: OrnamentColors = {
  background: 'FUNDO',
  ink: 'FILETE',
  title: 'TITULO',
  metal: 'METAL',
  foil: 'FOLHA',
  line: 'LINHA'
}

describe('enfeites da capa em arquivo', () => {
  it.each(COVER_PIECES)('%s: existe e só tem as cores do livro', (name) => {
    const svg = coverPiece(name, colors)
    expect(svg).toMatch(/<(path|circle|rect)/)
    expect(svg).not.toMatch(/#[0-9a-f]{3,6}|url\(|NaN|undefined/i)
  })
})

describe('cada opção tem um desenho', () => {
  it('só "none" é vazio, com ou sem desenho no meio', () => {
    for (const art of COVER_ARTS) expect(coverArtSvg(art, colors, 'single') === '').toBe(art === 'none')
    for (const top of COVER_TOPS) expect(coverTopSvg(top, colors) === '').toBe(top === 'none')
    for (const hasArt of [true, false]) {
      for (const frame of COVER_FRAMES) expect(coverFrameSvg(frame, colors, hasArt) === '').toBe(frame === 'none')
      for (const bottom of COVER_BOTTOMS) {
        expect(coverBottomSvg(bottom, colors, hasArt) === '').toBe(bottom === 'none')
      }
    }
  })
})

describe('visibleDesign', () => {
  it('as Dálias tomam o lugar de tudo; o Mar, o do enfeite de baixo', () => {
    expect(visibleDesign({ ...DEFAULT_COVER_DESIGN, frame: 'dahlias' })).toEqual({
      art: 'none',
      frame: 'dahlias',
      top: 'none',
      bottom: 'none'
    })
    expect(visibleDesign({ art: 'none', frame: 'sea', top: 'laurel', bottom: 'star' })).toEqual({
      art: 'none',
      frame: 'sea',
      top: 'laurel',
      bottom: 'none'
    })
  })

  it('a moldura Guirlanda não repete a guirlanda embaixo', () => {
    const cover = { ...DEFAULT_COVER_DESIGN, frame: 'flower-wreath', bottom: 'garland' } as const
    expect(visibleDesign(cover).bottom).toBe('none')
  })

  it('nas outras molduras, tudo aparece como ela escolheu', () => {
    expect(visibleDesign(DEFAULT_COVER_DESIGN)).toEqual(DEFAULT_COVER_DESIGN)
  })
})
