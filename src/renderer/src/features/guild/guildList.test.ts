import { describe, expect, it } from 'vitest'
import type { GuildName } from '../../../../shared/guild'
import { COUNTRIES, flagName, flagOf, flagUrl, SYMBOLS } from './flags'
import { drawName, groupByOrigin, lineFor, listOrigins } from './guildList'

const make = (name: string, origins: [string, string][] = [], book = '', note = ''): GuildName => ({
  id: name,
  number: 1,
  name,
  variations: [],
  origins: origins.map(([origin, meaning]) => ({ origin, meaning, link: '' })),
  note,
  uses: book ? [{ folderName: book, bookTitle: book, characterId: 'c', characterName: name }] : []
})

const names = [
  make('Samir', [['Árabe', 'companheiro']]),
  make('Hana', [['Árabe', 'felicidade'], ['Japonesa', 'flor']], 'O mapa'),
  make('Liam', [], '', 'irmão de alguém'),
  make('Ayah', [['arabe', 'sinal']])
]
const all = { use: null, origin: null, search: '' }

describe('lista da Guild', () => {
  it('agrupa por origem, em ordem alfabética, com os sem origem no fim', () => {
    expect(listOrigins(names)).toEqual(['Árabe', 'Japonesa'])
    expect(groupByOrigin(names, all).map((group) => [group.origin, group.names.map((name) => name.name)])).toEqual([
      ['Árabe', ['Ayah', 'Hana', 'Samir']],
      ['Japonesa', ['Hana']],
      ['', ['Liam']]
    ])
  })

  it('filtra por uso, por origem e pela busca, que olha o significado', () => {
    const shown = (filter: object) => groupByOrigin(names, { ...all, ...filter }).flatMap((g) => g.names.map((n) => n.name))
    expect(shown({ use: 'used' })).toEqual(['Hana', 'Hana'])
    expect(shown({ use: 'free', origin: 'Árabe' })).toEqual(['Ayah', 'Samir'])
    expect(shown({ origin: '' })).toEqual(['Liam'])
    expect(shown({ search: 'FELICIDADE', origin: 'Árabe' })).toEqual(['Hana'])
    expect(shown({ search: 'xyz' })).toEqual([])
  })

  it('mostra o significado da origem do grupo ou, sem ele, a observação', () => {
    expect(lineFor(names[1]!, 'Japonesa')).toBe('flor')
    expect(lineFor(names[2]!, '')).toBe('irmão de alguém')
  })

  it('sorteia um não usado, diferente do atual', () => {
    const drawn = [0, 0.5, 0.99].map((value) => drawName(names, 'Samir', () => value)?.name)
    expect(new Set(drawn)).toEqual(new Set(['Liam', 'Ayah']))
    expect(drawName([names[1]!], null)?.name).toBe('Hana')
    expect(drawName([], null)).toBeNull()
  })
})

describe('bandeiras da Guild', () => {
  it('sugere a do país ou um símbolo, e respeita a que ela escolheu', () => {
    expect(flagOf('Japonesa', {})).toBe('jp')
    expect(flagOf('Grego', {})).toBe('gr')
    expect(flagOf('Inglesa', {})).toBe('gb-eng')
    expect(flagOf('Itália', {})).toBe('it')
    expect(flagOf('Sul-africana', {})).toBe('za')
    expect(flagOf('Árabe', {})).toBe('simbolo-estrela')
    expect(flagOf('Mitologia grega', {})).toBe('simbolo-louros')
    expect(flagOf('Mitologia nórdica', {})).toBe('simbolo-raio')
    expect(flagOf('Terra do Nunca', {})).toBe('simbolo-pena')
    expect(flagOf('Árabe', { arabe: 'eg' })).toBe('eg')
  })

  it('tem todos os países, com o nome em português e um arquivo', () => {
    expect(COUNTRIES.length).toBeGreaterThan(200)
    expect(flagName('de')).toBe('Alemanha')
    expect(COUNTRIES.every(({ code, name }) => flagUrl(code) !== null && name !== code)).toBe(true)
    // Todas as sugestões existem.
    const known = new Set([...COUNTRIES, ...SYMBOLS].map(({ code }) => code))
    for (const origin of ['Alemã', 'Persa', 'Hebraica', 'Curda', 'Basca', 'Coreana', 'Celta', 'Maori', 'Suaíli']) {
      expect(known.has(flagOf(origin, {})), origin).toBe(true)
      expect(flagOf(origin, {}), origin).not.toBe('simbolo-pena')
    }
  })
})
