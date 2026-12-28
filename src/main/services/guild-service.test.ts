import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { pennantOf, type GuildNameInput } from '../../shared/guild'
import { openLibraryFile } from '../storage/library-file'
import { removeTempDir } from '../test-helpers'
import { addBookCharacter, saveBookCharacter, trashBookCharacter } from './character-service'
import { addGuildNames, editGuildName, readGuild, restoreGuildName, setGuildFlag, setGuildPennant, trashGuildName } from './guild-service'
import { getLibraryData } from './library-data-service'
import { createBook } from './library-service'
import { exportLibraryText } from './readable-export'

let libraryDir: string

beforeEach(() => {
  libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-guild-')), 'Livros')
})

afterEach(async () => {
  await removeTempDir(join(libraryDir, '..'))
})

const input = (name: string, changes: Partial<GuildNameInput> = {}): GuildNameInput => ({
  name,
  variations: [],
  origins: [],
  note: '',
  ...changes
})
const from = (origin: string, meaning = '', link = '') => ({ origin, meaning, link })

function newBook(title: string): string {
  const result = createBook(libraryDir, {
    title,
    genre: '',
    languages: ['pt-BR'],
    coverColor: 'green'
  })
  if (result.status !== 'created') throw new Error('o livro do teste não foi criado')
  return result.folderName
}

describe('Guild', () => {
  it('guarda nomes com várias origens e conta na barra lateral', () => {
    const result = addGuildNames(libraryDir, [
      input('Hana', { origins: [from('Árabe', 'felicidade', 'www.nomes.com/hana'), from('Japonesa', 'flor')], note: ' Duas famílias. ' }),
      input('Zain', { variations: ['Zayn'], origins: [from('', '')] })
    ])
    expect(result).toMatchObject({ added: 2, merged: 0 })
    const { names } = readGuild(libraryDir)
    expect(names[0]).toMatchObject({
      number: 1,
      name: 'Hana',
      origins: [from('Árabe', 'felicidade', 'https://www.nomes.com/hana'), from('Japonesa', 'flor')],
      note: 'Duas famílias.',
      uses: []
    })
    // Uma origem toda vazia não é guardada.
    expect(names[1]).toMatchObject({ number: 2, variations: ['Zayn'], origins: [] })
    expect(getLibraryData(libraryDir).names).toBe(2)
  })

  it('junta um nome repetido ao que já existe, também dentro da mesma lista', () => {
    addGuildNames(libraryDir, [input('Zain', { origins: [from('Árabe')] })])
    const result = addGuildNames(libraryDir, [
      input('zayn', { variations: ['Zain'], origins: [from('arabe', 'beleza')] }),
      input('Aridiana'),
      input('Aridiana', { note: 'do PDF' })
    ])
    expect(result).toMatchObject({ added: 1, merged: 2 })
    const { names } = readGuild(libraryDir)
    expect(names).toHaveLength(2)
    expect(names[0]).toMatchObject({ name: 'Zain', variations: ['zayn'], origins: [from('Árabe', 'beleza')] })
    expect(names[1]).toMatchObject({ name: 'Aridiana', note: 'do PDF' })
  })

  it('recusa nome vazio, link que não é site e lista vazia, sem guardar nada', () => {
    expect(() => addGuildNames(libraryDir, [])).toThrow('Escreva um nome')
    expect(() => addGuildNames(libraryDir, [input('Lina'), input('  ')])).toThrow('Escreva um nome')
    expect(() => addGuildNames(libraryDir, [input('Lina', { origins: [from('', '', 'file:///C:/x.exe')] })])).toThrow('endereço')
    expect(() => addGuildNames(libraryDir, [input('Lina', { origins: [from('', '', 'javascript:alert(1)')] })])).toThrow('endereço')
    expect(readGuild(libraryDir).names).toEqual([])
  })

  it('edita, sem deixar dois nomes iguais', () => {
    const { ids } = addGuildNames(libraryDir, [input('Amir'), input('Samir')])
    editGuildName(libraryDir, ids[0], input('Amir', { variations: ['Ameer'], origins: [from('Persa')] }))
    expect(readGuild(libraryDir).names[0]).toMatchObject({ variations: ['Ameer'], origins: [from('Persa')] })
    expect(() => editGuildName(libraryDir, ids[0], input('SAMIR'))).toThrow('“Samir” já está na Guild')
    expect(() => editGuildName(libraryDir, 'nada', input('Outro'))).toThrow('não encontrado')
  })

  it('exclui com Desfazer e não reaproveita o número do registro', () => {
    const { ids } = addGuildNames(libraryDir, [input('Lina', { origins: [from('Árabe', 'delicada')] })])
    const deletedAt = trashGuildName(libraryDir, ids[0])
    expect(readGuild(libraryDir).names).toEqual([])
    expect(() => restoreGuildName(libraryDir, ids[0], 'outra data')).toThrow('não está mais na lixeira')
    addGuildNames(libraryDir, [input('Dalia')])
    restoreGuildName(libraryDir, ids[0], deletedAt)
    const { names } = readGuild(libraryDir)
    expect(names.map(({ name, number }) => [name, number])).toEqual([['Lina', 1], ['Dalia', 2]])
    expect(names[0]?.origins).toEqual([from('Árabe', 'delicada')])
  })

  it('diz em que livros o nome já é de um personagem, pelo nome e pelos apelidos', () => {
    addGuildNames(libraryDir, [input('Hana'), input('Layla', { variations: ['Laila'] }), input('Omar')])
    const first = newBook('O mapa')
    const second = newBook('O farol')
    const hana = addBookCharacter(libraryDir, first, 'Hana Souza')
    expect(hana.name).toBe('Hana Souza')
    const other = addBookCharacter(libraryDir, second)
    saveBookCharacter(libraryDir, second, other.id, { ...other, name: 'A faroleira', aliases: ['Laila', 'Lau'] })
    addBookCharacter(libraryDir, second, 'Hanako')

    const uses = () => Object.fromEntries(readGuild(libraryDir).names.map((name) => [name.name, name.uses]))
    expect(uses()['Hana']).toEqual([
      { folderName: first, bookTitle: 'O mapa', characterId: hana.id, characterName: 'Hana Souza' }
    ])
    expect(uses()['Layla']).toMatchObject([{ bookTitle: 'O farol', characterName: 'A faroleira' }])
    expect(uses()['Omar']).toEqual([])

    trashBookCharacter(libraryDir, first, hana.id)
    expect(uses()['Hana']).toEqual([])
  })

  it('guarda a bandeira de uma origem e volta à sugerida', () => {
    setGuildFlag(libraryDir, 'Árabe', 'eg')
    setGuildFlag(libraryDir, 'arabe', 'gb-eng')
    expect(readGuild(libraryDir).flags).toEqual({ arabe: 'gb-eng' })
    setGuildFlag(libraryDir, 'Árabe', null)
    expect(readGuild(libraryDir).flags).toEqual({})
    expect(() => setGuildFlag(libraryDir, 'Árabe', '../x')).toThrow('bandeira desconhecida')
    expect(() => setGuildFlag(libraryDir, ' ', 'eg')).toThrow('sem origem')
  })

  it('guarda a cor da flâmula de uma folha, da "Sem origem" e de todas', () => {
    setGuildPennant(libraryDir, 'Árabe', 'vinho')
    setGuildPennant(libraryDir, '', 'ameixa')
    const own = readGuild(libraryDir).pennants
    expect(own).toEqual({ arabe: 'vinho', '': 'ameixa' })
    expect([pennantOf('arabe', own), pennantOf('', own), pennantOf('Grega', own)]).toEqual(['vinho', 'ameixa', 'marfim'])
    setGuildPennant(libraryDir, null, 'petroleo')
    const all = readGuild(libraryDir).pennants
    expect([pennantOf('Árabe', all), pennantOf('', all), pennantOf('Grega', all)]).toEqual(['petroleo', 'petroleo', 'petroleo'])
    setGuildPennant(libraryDir, 'Grega', 'marfim')
    expect(pennantOf('Grega', readGuild(libraryDir).pennants)).toBe('marfim')
    expect(() => setGuildPennant(libraryDir, 'Árabe', 'rosa-choque')).toThrow('cor desconhecida')
    expect(() => setGuildPennant(libraryDir, 7, 'vinho')).toThrow('folha desconhecida')
  })

  it('entra na cópia para ler', () => {
    addGuildNames(libraryDir, [input('Zain', { variations: ['Zayn'], origins: [from('Árabe', 'beleza')], note: 'gosto muito' })])
    const db = openLibraryFile(libraryDir)
    try {
      expect(exportLibraryText(db)).toMatch(/Zain \/ Zayn\s+Árabe: beleza\s+gosto muito/)
    } finally {
      db.close()
    }
  })
})
