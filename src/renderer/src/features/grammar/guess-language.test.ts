import { describe, expect, it } from 'vitest'
import { guessLanguage } from './guess-language'

describe('guessLanguage: em que idioma está uma ideia ou um fragmento', () => {
  it.each([
    'Um faroleiro recebe cartas de um navio que afundou há cem anos.',
    'E se a princesa fosse o dragão?',
    'Ela foram embora sem dizer nada.',
    'O silêncio tem peso.',
    'Saudade de um lugar onde nunca estive',
    'música triste, chuva na janela'
  ])('português: %s', (text) => expect(guessLanguage(text)).toBe('pt-BR'))

  it.each([
    'A lighthouse keeper receives letters from a ship that sank a century ago.',
    'What if the princess was the dragon?',
    'She don’t know who he is.',
    'I shall be myself',
    'The silence is heavy',
    'He never came back.'
  ])('inglês: %s', (text) => expect(guessLanguage(text)).toBe('en-US'))

  it.each([
    'Il guardiano del faro riceve lettere da una nave affondata cento anni fa.',
    'E se la principessa fosse il drago?',
    'Non so chi sono.',
    'Il silenzio è pesante',
    'La ragazza che sognava il mare'
  ])('italiano: %s', (text) => expect(guessLanguage(text)).toBe('it-IT'))

  it('sem pistas, fica o idioma de sempre (português) ou o que for dado', () => {
    expect(guessLanguage('')).toBe('pt-BR')
    expect(guessLanguage('123 …')).toBe('pt-BR')
    expect(guessLanguage('Kael', 'en-US')).toBe('en-US')
  })
})
