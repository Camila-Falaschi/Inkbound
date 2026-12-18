import { describe, expect, it } from 'vitest'
import { caretAfterSpaceAtLineEnd } from './line-end-caret'

// A conta de quando o cursor precisa ficar no fim da linha de cima (o resto depende do
// navegador desenhar as linhas e foi conferido no app de teste).
describe('o cursor depois de um espaço no fim da linha', () => {
  const lineEnd = { hasTextAfter: true, topBefore: 100, topAfter: 131.5 }

  it('fica na linha de cima quando o espaço termina a linha e há texto depois', () => {
    expect(caretAfterSpaceAtLineEnd({ charBefore: ' ', ...lineEnd })).toBe(true)
    expect(caretAfterSpaceAtLineEnd({ charBefore: '\u00a0', ...lineEnd })).toBe(true)
  })

  it('não mexe no meio de uma linha', () => {
    expect(caretAfterSpaceAtLineEnd({ charBefore: ' ', hasTextAfter: true, topBefore: 100, topAfter: 100 })).toBe(false)
    expect(caretAfterSpaceAtLineEnd({ charBefore: ' ', hasTextAfter: true, topBefore: 100, topAfter: 101.5 })).toBe(false)
  })

  it('não mexe quando o que vem antes não é um espaço', () => {
    expect(caretAfterSpaceAtLineEnd({ charBefore: 'a', ...lineEnd })).toBe(false)
    expect(caretAfterSpaceAtLineEnd({ charBefore: '', ...lineEnd })).toBe(false)
  })

  it('não mexe no fim do parágrafo (ali o navegador já desenha certo)', () => {
    expect(caretAfterSpaceAtLineEnd({ charBefore: ' ', ...lineEnd, hasTextAfter: false })).toBe(false)
  })
})
