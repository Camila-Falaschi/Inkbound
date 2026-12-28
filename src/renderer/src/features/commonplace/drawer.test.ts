import { SEPARATOR_TEXT } from '../../../../shared/separator-text'
import { describe, expect, it } from 'vitest'
import { filterFragments, fragmentDragHtml, fragmentSlice } from './drawer'

const fragments = [
  { id: '1', title: 'Cartografia', text: 'Mapas são promessas.', source: 'Anônimo', meaning: '' },
  { id: '2', title: '', text: 'petricor', source: '', meaning: 'o cheiro da chuva na terra seca' },
  { id: '3', title: '', text: 'Gaivotas discutindo como velhas tias.', source: '', meaning: '' }
]

describe('busca da gaveta', () => {
  it('busca vazia mostra todos', () => {
    expect(filterFragments(fragments, '  ').map((f) => f.id)).toEqual(['1', '2', '3'])
  })

  it('acha no título, no texto, na fonte e no significado, sem diferenciar maiúsculas nem acentos', () => {
    expect(filterFragments(fragments, 'cartografia').map((f) => f.id)).toEqual(['1'])
    expect(filterFragments(fragments, 'MAPAS').map((f) => f.id)).toEqual(['1'])
    expect(filterFragments(fragments, 'anonimo').map((f) => f.id)).toEqual(['1'])
    expect(filterFragments(fragments, 'chuva').map((f) => f.id)).toEqual(['2'])
    expect(filterFragments(fragments, 'dragão')).toEqual([])
  })
})

describe('o fragmento no texto', () => {
  it('só o texto, num parágrafo aberto (junta-se ao parágrafo do cursor)', () => {
    expect(fragmentSlice({ text: 'Mapas são promessas.' })).toEqual({
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Mapas são promessas.' }] }],
      openStart: 1,
      openEnd: 1
    })
  })

  it('linhas quebradas viram quebras de linha no mesmo parágrafo', () => {
    expect(fragmentSlice({ text: 'Primeira linha\nSegunda linha' }).content).toEqual([
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Primeira linha' }, { type: 'hardBreak' }, { type: 'text', text: 'Segunda linha' }]
      }
    ])
  })

  it('para arrastar: HTML com as quebras e os caracteres especiais protegidos', () => {
    expect(fragmentDragHtml({ text: 'A <casa> & o "mar"\nfim' })).toBe(
      '<p>A &lt;casa&gt; &amp; o &quot;mar&quot;<br>fim</p>'
    )
  })
})

describe('a fileira que separa ideias (ajuste 36)', () => {
  it('vira a linha do editor, ao inserir e ao arrastar', () => {
    const fragment = { text: `um\n${SEPARATOR_TEXT}\ndois` }
    const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
    expect(fragmentSlice(fragment)).toEqual({
      content: [paragraph('um'), { type: 'horizontalRule' }, paragraph('dois')],
      openStart: 1,
      openEnd: 1
    })
    expect(fragmentDragHtml(fragment)).toBe('<p>um</p><hr><p>dois</p>')
  })
})
