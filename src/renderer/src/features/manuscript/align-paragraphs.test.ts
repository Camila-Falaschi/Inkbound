import { describe, expect, it } from 'vitest'
import { alignmentPads, naturalTops } from './align-paragraphs'

describe('alinhar parágrafos', () => {
  it('quem está mais alto desce até o outro, e tudo abaixo desce junto', () => {
    // A: parágrafos em 100, 150, 200; B: 100, 180, 230 (o 2º de A é mais curto).
    expect(alignmentPads([100, 150, 200], [100, 180, 230])).toEqual({ padA: [0, 30, 0], padB: [0, 0, 0] })
    // Ali, depois de A descer 30, o 3º fica em 230 nos dois: nada mais. Aqui o 3º de A
    // estaria em 260 + 30 = 290: agora é B que desce 60.
    expect(alignmentPads([100, 150, 260], [100, 180, 230])).toEqual({ padA: [0, 30, 0], padB: [0, 0, 60] })
  })

  it('títulos de tamanhos diferentes: o primeiro parágrafo também se alinha', () => {
    expect(alignmentPads([140, 200], [120, 180])).toEqual({ padA: [0, 0], padB: [20, 0] })
  })

  it('uma coluna com mais parágrafos: os de sobra não mudam', () => {
    expect(alignmentPads([100, 150, 200, 250], [100, 170])).toEqual({ padA: [0, 20, 0, 0], padB: [0, 0] })
  })

  it('a posição natural: tira os espaços dos parágrafos de cima (não o do próprio)', () => {
    expect(naturalTops([100, 180, 230], [0, 30, 0])).toEqual([100, 180, 200])
  })
})
