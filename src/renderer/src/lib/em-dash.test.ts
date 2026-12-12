import { describe, expect, it } from 'vitest'
import { doubleHyphenStart } from './em-dash'

describe('"--" vira travessão', () => {
  it('um hífen digitado logo depois de outro forma o par (e diz onde ele começa)', () => {
    expect(doubleHyphenStart('-', '-')).toBe(0)
    expect(doubleHyphenStart('Ela disse -', '-')).toBe(10)
  })

  it('um hífen sozinho, ou depois de outra coisa, fica como está', () => {
    expect(doubleHyphenStart('', '-')).toBeNull()
    expect(doubleHyphenStart('guarda', '-')).toBeNull()
    expect(doubleHyphenStart('guarda-', 'c')).toBeNull()
  })

  it('"---" fica "—-": o hífen depois de um travessão não vira nada', () => {
    expect(doubleHyphenStart('—', '-')).toBeNull()
  })

  it('só conta o que foi digitado agora, um hífen por vez', () => {
    expect(doubleHyphenStart('-', '--')).toBeNull()
    expect(doubleHyphenStart('-', '—')).toBeNull()
  })
})
