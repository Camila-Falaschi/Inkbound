import { describe, expect, it } from 'vitest'
import { seedName } from './labels'

describe('nome da seed numa linha', () => {
  it('com título, o título', () => {
    expect(seedName({ title: 'O Faroleiro', premise: 'Um faroleiro recebe cartas endereçadas ao mar.' })).toBe(
      'O Faroleiro'
    )
  })

  it('sem título, a ideia inteira quando é curta', () => {
    expect(seedName({ title: '', premise: '  Duas irmãs e um mapa. ' })).toBe('Duas irmãs e um mapa.')
  })

  it('ideia longa: corta numa palavra inteira, com reticências', () => {
    const name = seedName({
      title: '',
      premise: 'Um faroleiro recebe cartas endereçadas ao mar e começa a responder uma por uma.'
    })
    expect(name).toBe('Um faroleiro recebe cartas endereçadas ao mar e…')
    expect(name.length).toBeLessThanOrEqual(49)
  })
})
