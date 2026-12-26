import { describe, expect, it } from 'vitest'
import { isSeparatorText, SEPARATOR_TEXT, separatedParts, withoutSeparators } from './separator-text'

const L = SEPARATOR_TEXT

describe('a linha que separa ideias nos textos simples', () => {
  it('só uma linha feita toda de traços conta', () => {
    expect(isSeparatorText(L)).toBe(true)
    expect(isSeparatorText(`fim ${L}`)).toBe(false)
    expect(isSeparatorText('———')).toBe(false) // travessões
    expect(isSeparatorText('')).toBe(false)
  })

  it('divide o texto, sem as linhas em branco encostadas nela', () => {
    expect(separatedParts(`um\ndois\n\n${L}\n\ntrês\n\nquatro`)).toEqual(['um\ndois', null, 'três\n\nquatro'])
    expect(separatedParts(`${L}\num\n${L}`)).toEqual([null, 'um', null])
  })

  it('um texto sem ela fica igual', () => {
    expect(separatedParts('\num\n\n')).toEqual(['\num\n\n'])
    expect(separatedParts('')).toEqual([''])
    expect(withoutSeparators('um\n\ndois')).toBe('um\n\ndois')
  })

  it('no resumo, ela some', () => {
    expect(withoutSeparators(`um\n${L}\ndois`)).toBe('um\ndois')
  })
})
