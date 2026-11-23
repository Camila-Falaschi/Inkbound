import { describe, expect, it } from 'vitest'
import type { BookCharacter } from '../../../../shared/characters'
import { avatarColor, filterCharacters, groupCharacters, initialOf } from './people'

function character(name: string, extra: Partial<BookCharacter> = {}): BookCharacter {
  return {
    id: `id-${name}`,
    name,
    role: '',
    summary: '',
    main: false,
    fields: [],
    notes: '',
    relations: [],
    createdAt: '2026-11-23T10:00:00.000Z',
    updatedAt: '2026-11-23T10:00:00.000Z',
    ...extra
  }
}

describe('o círculo do personagem', () => {
  it('a inicial é a primeira letra do nome, maiúscula; sem nome, "?"', () => {
    expect(initialOf('  luna')).toBe('L')
    expect(initialOf('Élias')).toBe('É')
    expect(initialOf('   ')).toBe('?')
  })

  it('a cor sai do id: sempre a mesma, de 1 a 5', () => {
    const colors = Array.from({ length: 50 }, (_, i) => avatarColor(`personagem-${i}`))
    expect(colors.every((color) => color >= 1 && color <= 5)).toBe(true)
    expect(new Set(colors).size).toBe(5)
    expect(avatarColor('abc')).toBe(avatarColor('abc'))
  })
})

describe('a lista', () => {
  const luna = character('Luna', { main: true, role: 'Protagonista' })
  const kael = character('Kael', { role: 'Irmão da Luna' })
  const mira = character('Mira', { summary: 'Amiga de infância, filha do ferreiro.' })

  it('a busca olha o nome, o papel e a linha curta, sem maiúsculas nem acentos', () => {
    expect(filterCharacters([luna, kael, mira], 'irmao')).toEqual([kael])
    expect(filterCharacters([luna, kael, mira], 'FERREIRO')).toEqual([mira])
    expect(filterCharacters([luna, kael, mira], '  ')).toEqual([luna, kael, mira])
  })

  it('separa principais e secundários, cada um por nome', () => {
    expect(groupCharacters([mira, luna, kael])).toEqual({ main: [luna], others: [kael, mira] })
  })
})
