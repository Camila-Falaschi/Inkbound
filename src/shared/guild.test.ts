import { describe, expect, it } from 'vitest'
import { containsName, findSameName, mergeOrigins, originKey, parseNameList, splitNames } from './guild'

describe('nomes da Guild', () => {
  it('separa as variações, sem vazias nem repetidas', () => {
    expect(splitNames(' Zain /  Zayn / / Zain')).toEqual(['Zain', 'Zayn'])
    expect(splitNames('  ')).toEqual([])
  })

  it('compara sem acentos nem maiúsculas', () => {
    expect(originKey('  Árabe ')).toBe('arabe')
    const list = [{ name: 'Zain', variations: ['Zayn'] }, { name: 'Hana', variations: [] }]
    expect(findSameName(list, ['ZAYN'])?.name).toBe('Zain')
    expect(findSameName(list, ['Hanako'])).toBeNull()
  })

  it('acha o nome só como palavra inteira', () => {
    expect(containsName('Hana Souza', 'hana')).toBe(true)
    expect(containsName('Hanako Souza', 'Hana')).toBe(false)
    expect(containsName('Rosetta de Adria', 'Rosetta de Adria')).toBe(true)
    expect(containsName('José', 'Jose')).toBe(true)
    expect(containsName('Hana', '…')).toBe(false)
  })

  it('junta as origens sem perder o que já estava escrito', () => {
    const arabic = { origin: 'Árabe', meaning: 'felicidade', link: '' }
    expect(mergeOrigins([arabic], [{ origin: 'arabe', meaning: '', link: 'https://a.com/' }])).toEqual([
      { ...arabic, link: 'https://a.com/' }
    ])
    expect(mergeOrigins([arabic], [{ origin: 'Japonesa', meaning: 'flor', link: '' }])).toHaveLength(2)
    // Outro significado na mesma origem não apaga o primeiro.
    expect(mergeOrigins([arabic], [{ origin: 'Árabe', meaning: 'bênção', link: '' }])).toEqual([
      arabic,
      { origin: 'Árabe', meaning: 'bênção', link: '' }
    ])
  })

  it('lê uma lista colada', () => {
    const text = 'Nomes árabes:\r\n- Yasmin\n• Zain / Zayn\n\n3. Layla - noite\nJean-Luc\nMarilyn — a maga - a mais forte\nAmir: príncipe'
    expect(parseNameList(text)).toEqual([
      { names: ['Yasmin'], detail: '' },
      { names: ['Zain', 'Zayn'], detail: '' },
      { names: ['Layla'], detail: 'noite' },
      { names: ['Jean-Luc'], detail: '' },
      { names: ['Marilyn'], detail: 'a maga - a mais forte' },
      { names: ['Amir'], detail: 'príncipe' }
    ])
  })
})
