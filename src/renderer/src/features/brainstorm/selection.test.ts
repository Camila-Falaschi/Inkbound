import { describe, expect, it } from 'vitest'
import { fragmentTextFrom, sliceForManuscript, type SliceJSON } from './selection'

describe('texto do fragmento a partir da seleção', () => {
  it('tira os espaços das pontas', () => {
    expect(fragmentTextFrom('  Ela guardava a janela aberta. ')).toBe('Ela guardava a janela aberta.')
  })

  it('mantém um parágrafo por linha', () => {
    expect(fragmentTextFrom('Primeiro parágrafo.\nSegundo parágrafo.')).toBe('Primeiro parágrafo.\nSegundo parágrafo.')
  })

  it('junta espaços repetidos e tira espaços nas pontas de cada linha', () => {
    expect(fragmentTextFrom('Uma   frase  \n   outra\tfrase')).toBe('Uma frase\noutra frase')
  })

  it('deixa no máximo uma linha vazia entre parágrafos', () => {
    expect(fragmentTextFrom('Antes.\n\n\n\nDepois.')).toBe('Antes.\n\nDepois.')
  })

  it('só espaços e linhas vazias viram texto vazio', () => {
    expect(fragmentTextFrom(' \n \n ')).toBe('')
  })
})

describe('trecho para o manuscrito', () => {
  const slice: SliceJSON = {
    openStart: 1,
    openEnd: 1,
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'janela ' },
          { type: 'text', text: 'aberta', marks: [{ type: 'bold' }, { type: 'reused', attrs: { sceneId: 'x' } }] },
          { type: 'text', text: ' sempre', marks: [{ type: 'reused', attrs: { sceneId: 'x' } }] }
        ]
      }
    ]
  }

  it('tira as marcas que o manuscrito não conhece e mantém as outras', () => {
    const result = sliceForManuscript(slice, ['bold', 'italic', 'underline'])
    expect(result).toEqual({
      openStart: 1,
      openEnd: 1,
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'janela ' },
            { type: 'text', text: 'aberta', marks: [{ type: 'bold' }] },
            { type: 'text', text: ' sempre' }
          ]
        }
      ]
    })
  })

  it('não muda o trecho original', () => {
    const before = JSON.stringify(slice)
    sliceForManuscript(slice, ['bold'])
    expect(JSON.stringify(slice)).toBe(before)
  })

  it('trecho vazio continua vazio', () => {
    expect(sliceForManuscript({}, ['bold'])).toEqual({})
  })
})
