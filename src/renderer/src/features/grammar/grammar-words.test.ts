import { describe, expect, it } from 'vitest'
import type { BookGrammarWords, GrammarException, GrammarIssue } from '../../../../shared/grammar'
import { exceptionFor, filterFor, keepAll, placeOf, wordsOf } from './grammar-words'

const paragraph = 'Kael disse: Nós vai embora amanhã com a cartta.'

function issue(text: string, ruleId = 'R', kind: GrammarIssue['kind'] = 'grammar'): GrammarIssue {
  return { offset: paragraph.indexOf(text), length: text.length, kind, message: 'Explicação.', replacements: [], ruleId }
}

function saved(input: ReturnType<typeof exceptionFor>, id = 'x'): GrammarException {
  return { ...input, id, createdAt: '2026-12-02T10:00:00.000Z' }
}

function words(exceptions: GrammarException[], names: string[] = []): BookGrammarWords {
  return { exceptions, names }
}

const nosVai = issue('Nós vai', 'CONCORDANCIA')
const cartta = issue('cartta', 'SPELL', 'spelling')
const kael = issue('Kael', 'SPELL', 'spelling')

describe('wordsOf e placeOf', () => {
  it('separa um nome em palavras', () => {
    expect(wordsOf('Kael Arden-Vale, o Velho')).toEqual(['Kael', 'Arden', 'Vale', 'o', 'Velho'])
  })

  it('o lugar de um erro: o trecho e até 24 letras antes e depois', () => {
    expect(placeOf(paragraph, nosVai)).toEqual({ text: 'Nós vai', before: 'Kael disse: ', after: ' embora amanhã com a car' })
  })
})

describe('filterFor', () => {
  it('sem nada guardado, tudo aparece', () => {
    expect(filterFor(words([]), 'pt-BR')).toBe(keepAll)
  })

  it('os nomes do livro não são erro, em qualquer idioma e maiúscula ou minúscula', () => {
    const filter = filterFor(words([], ['Kael Arden']), 'en-US')
    expect(filter(paragraph, [kael, cartta])).toEqual([cartta])
    expect(filter('kael', [{ ...kael, offset: 0 }])).toEqual([])
  })

  it('a palavra do dicionário vale só no idioma dela', () => {
    const word = saved(exceptionFor('word', paragraph, cartta, 'pt-BR'))
    expect(filterFor(words([word]), 'pt-BR')(paragraph, [nosVai, cartta])).toEqual([nosVai])
    expect(filterFor(words([word]), 'en-US')(paragraph, [nosVai, cartta])).toEqual([nosVai, cartta])
  })

  it('Ignorar vale só naquele lugar', () => {
    const ignore = saved(exceptionFor('ignore', paragraph, nosVai, 'pt-BR'))
    const filter = filterFor(words([ignore]), 'pt-BR')
    expect(filter(paragraph, [nosVai, cartta])).toEqual([cartta])
    // O mesmo erro em outra frase continua marcado.
    const other = 'Depois, Nós vai voltar.'
    const there = { ...nosVai, offset: other.indexOf('Nós vai') }
    expect(filter(other, [there])).toEqual([there])
  })

  it('a regra desligada some do idioma dela', () => {
    const rule = saved(exceptionFor('rule', paragraph, nosVai, 'pt-BR'))
    expect(rule).toMatchObject({ kind: 'rule', value: 'CONCORDANCIA', label: 'Explicação.' })
    expect(filterFor(words([rule]), 'pt-BR')(paragraph, [nosVai, cartta])).toEqual([cartta])
  })

  it('um erro de gramática com uma palavra conhecida e outras não continua', () => {
    const filter = filterFor(words([], ['Kael']), 'pt-BR')
    const kaelDisse = issue('Kael disse')
    expect(filter(paragraph, [kaelDisse])).toEqual([kaelDisse])
  })
})
