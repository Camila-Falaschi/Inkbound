import { existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StorageError } from '../storage/errors'
import { libraryFilePath, LIBRARY_DIR_NAME, openLibraryFile } from '../storage/library-file'
import { LIBRARY_MIGRATIONS } from '../storage/library-migrations'
import { SAFETY_DIR_NAME } from '../storage/safety-copy'
import { removeTempDir } from '../test-helpers'
import { getBookBrainstorm } from './brainstorm-service'
import { createBook, getBookOverview, listBooks, withBook } from './library-service'
import {
  addFragment,
  addSeed,
  addTag,
  editFragment,
  editSeed,
  getLibraryData,
  lastSevenDays,
  latestLibraryCopyAt,
  LibraryDataError,
  listCommonplace,
  listSeedBoard,
  listTags,
  mergeTag,
  noteWritingDay,
  openSeedStory,
  promoteSeedToBook,
  renameTag,
  restoreFragment,
  restoreLibraryData,
  restoreSeed,
  restoreTag,
  saveSeedStoryDetails,
  saveSeedStoryText,
  trashFragment,
  trashSeed,
  trashTag,
  writingWeek
} from './library-data-service'

let libraryDir: string

beforeEach(() => {
  libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
})

afterEach(async () => {
  await removeTempDir(join(libraryDir, '..'))
})

// Grava direto no banco, só para testar as contagens (as telas de criar vêm no C1 e no S1).
function insertRows(sql: string): void {
  const db = openLibraryFile(libraryDir)
  try {
    db.exec(sql)
  } finally {
    db.close()
  }
}

describe('banco da biblioteca', () => {
  it('nasce vazio na primeira vez, numa pasta que a estante ignora', () => {
    createBook(libraryDir, { title: 'O Último Dragão', genre: '', languages: ['pt-BR'], coverColor: 'green' })
    expect(getLibraryData(libraryDir)).toEqual({ fragments: 0, seeds: 0, names: 0 })
    expect(existsSync(libraryFilePath(libraryDir))).toBe(true)
    expect(listBooks(libraryDir).map((entry) => entry.folderName)).toEqual(['O Último Dragão'])
  })

  it('conta fragmentos e seeds fora da lixeira; seed promovida sai do quadro', () => {
    getLibraryData(libraryDir)
    insertRows(`
      INSERT INTO fragment (id, kind, text, created_at, updated_at) VALUES ('f1', 'phrase', 'A casa guardava as vozes.', 'x', 'x');
      INSERT INTO fragment (id, kind, text, created_at, updated_at, deleted_at) VALUES ('f2', 'word', 'petricor', 'x', 'x', 'x');
      INSERT INTO seed (id, premise, created_at, updated_at) VALUES ('s1', 'Um faroleiro recebe cartas para o mar.', 'x', 'x');
      INSERT INTO seed (id, premise, created_at, updated_at, promoted_at) VALUES ('s2', 'A última encadernadora.', 'x', 'x', 'x');
    `)
    expect(getLibraryData(libraryDir)).toEqual({ fragments: 1, seeds: 1, names: 0 })
  })

  it('o banco recusa dados inválidos (tipo de fragmento, quest sem ideia)', () => {
    getLibraryData(libraryDir)
    expect(() =>
      insertRows(`INSERT INTO fragment (id, kind, text, created_at, updated_at) VALUES ('f', 'image', 'x', 'x', 'x')`)
    ).toThrow()
    expect(() =>
      insertRows(`INSERT INTO seed (id, premise, created_at, updated_at) VALUES ('s', '   ', 'x', 'x')`)
    ).toThrow()
  })

  it('cópia de segurança na abertura (quando pedida), na pasta .seguranca da biblioteca', () => {
    const safetyDir = join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME)
    getLibraryData(libraryDir, { safetyCopy: true }) // acabou de nascer, vazio: sem cópia
    expect(existsSync(safetyDir)).toBe(false)
    expect(latestLibraryCopyAt(libraryDir)).toBeNull()

    getLibraryData(libraryDir, { safetyCopy: true }) // já existia: primeira cópia
    expect(readdirSync(safetyDir)).toHaveLength(1)
    getLibraryData(libraryDir, { safetyCopy: true }) // não mudou desde a cópia: não repete
    expect(readdirSync(safetyDir)).toHaveLength(1)
    expect(latestLibraryCopyAt(libraryDir)).not.toBeNull()
  })

  it('banco danificado: erro claro; restaurar volta a cópia e guarda o estragado', () => {
    getLibraryData(libraryDir)
    getLibraryData(libraryDir, { safetyCopy: true }) // cópia de abertura
    writeFileSync(libraryFilePath(libraryDir), 'não é um banco de dados '.repeat(10))

    expect(() => getLibraryData(libraryDir)).toThrow(StorageError)
    restoreLibraryData(libraryDir)
    expect(getLibraryData(libraryDir)).toEqual({ fragments: 0, seeds: 0, names: 0 })
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith('biblioteca.inkbound.danificado'))).toBe(true)
  })
})

describe('Commonplace: tags e título (ajuste 42)', () => {
  const tagOf = (name: string) => listTags(libraryDir).find((tag) => tag.name === name)!.id
  const tagsNow = () => listTags(libraryDir).map((tag) => tag.name)

  it('nasce com as cinco tags do começo', () => {
    expect(tagsNow()).toEqual(['Inspiração', 'Poemas', 'Orientações', 'Bastidores', 'Referências'])
  })

  it('uma biblioteca de antes ganha as tags, e os fragmentos ficam como estavam', () => {
    const old = openLibraryFile(libraryDir, LIBRARY_MIGRATIONS.slice(0, 9))
    old.exec(`
      INSERT INTO fragment (id, kind, text, source, created_at, updated_at, deleted_at) VALUES
        ('f1', 'quote', 'A esperança…', 'Emily Dickinson', '2026-09-01', '2026-09-02', NULL),
        ('f2', 'phrase', 'Excluída.', '', '2026-09-01', '2026-09-02', 'x')
    `)
    old.close()
    expect(listCommonplace(libraryDir)).toEqual([
      {
        id: 'f1', kind: 'quote', title: '', text: 'A esperança…', source: 'Emily Dickinson', meaning: '', tagIds: [],
        createdAt: '2026-09-01', updatedAt: '2026-09-02'
      }
    ])
    expect(tagsNow()).toHaveLength(5)
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith(`antes-da-versao-${LIBRARY_MIGRATIONS.length}.inkbound`))).toBe(true)
  })

  it('guarda e muda o título e as tags; número de tag que não existe fica de fora', () => {
    const [poems, guides] = [tagOf('Poemas'), tagOf('Orientações')]
    const added = addFragment(libraryDir, { ...phrase('Um farol.'), title: '  O  farol ', tagIds: [guides, poems, 999, 'x', poems] })
    expect(added.title).toBe('O farol')
    expect(added.tagIds).toEqual([poems, guides])
    const edited = editFragment(libraryDir, added.id, { ...phrase('Um farol.'), title: '', tagIds: [guides] })
    expect([edited.title, edited.tagIds]).toEqual(['', [guides]])
    expect(listCommonplace(libraryDir)).toEqual([edited])
  })

  it('criar uma tag que já existe devolve a que existe, sem contar acentos e maiúsculas', () => {
    const created = addTag(libraryDir, '  Diálogos ')
    expect(created.name).toBe('Diálogos')
    expect(addTag(libraryDir, 'DIALOGOS')).toEqual(created)
    expect(tagsNow()).toHaveLength(6)
    expect(() => addTag(libraryDir, '   ')).toThrow('Escreva o nome')
    expect(() => addTag(libraryDir, 'a'.repeat(31))).toThrow(LibraryDataError)
    expect(() => addTag(libraryDir, null)).toThrow(LibraryDataError)
  })

  it('renomear: aceita trocar só os acentos; recusa o nome de outra tag', () => {
    renameTag(libraryDir, tagOf('Poemas'), 'poemas')
    expect(tagsNow()).toContain('poemas')
    expect(() => renameTag(libraryDir, tagOf('poemas'), 'referencias')).toThrow('Juntar com')
    expect(() => renameTag(libraryDir, 999, 'Outra')).toThrow('não encontrada')
  })

  it('juntar passa os fragmentos para a outra tag, sem repetir', () => {
    const lines = addTag(libraryDir, 'Falas').id
    const talks = addTag(libraryDir, 'Diálogos').id
    const one = addFragment(libraryDir, { ...phrase('Um.'), tagIds: [lines] })
    const both = addFragment(libraryDir, { ...phrase('Dois.'), tagIds: [lines, talks] })
    mergeTag(libraryDir, lines, talks)
    const tagsOf = (id: string) => listCommonplace(libraryDir).find((fragment) => fragment.id === id)!.tagIds
    expect([tagsOf(one.id), tagsOf(both.id)]).toEqual([[talks], [talks]])
    expect(tagsNow()).not.toContain('Falas')
    expect(() => mergeTag(libraryDir, talks, talks)).toThrow(LibraryDataError)
    expect(() => mergeTag(libraryDir, talks, 999)).toThrow('não encontrada')
    expect(tagsNow()).toContain('Diálogos') // o pedido recusado não mudou nada
  })

  it('excluir uma tag não exclui os fragmentos; Desfazer devolve a tag a eles', () => {
    const poems = tagOf('Poemas')
    const fragment = addFragment(libraryDir, { ...phrase('Um farol.'), tagIds: [poems] })
    const deletedAt = trashTag(libraryDir, poems)
    expect(listCommonplace(libraryDir)[0]!.tagIds).toEqual([])
    editFragment(libraryDir, fragment.id, phrase('Um farol aceso.')) // editar no meio não perde a ligação
    restoreTag(libraryDir, poems, deletedAt)
    expect(listCommonplace(libraryDir)[0]!.tagIds).toEqual([poems])
    expect(() => restoreTag(libraryDir, poems, deletedAt)).toThrow('não está mais na lixeira')
  })

  it('Desfazer a exclusão é recusado se já existe outra com o mesmo nome', () => {
    const poems = tagOf('Poemas')
    const deletedAt = trashTag(libraryDir, poems)
    addTag(libraryDir, 'poemas')
    expect(() => restoreTag(libraryDir, poems, deletedAt)).toThrow('Já existe')
  })
})

describe('Commonplace: fragmentos', () => {
  it('guarda um fragmento e devolve como ficou gravado', () => {
    const now = new Date('2026-10-08T15:00:00.000Z')
    const fragment = addFragment(
      libraryDir,
      { kind: 'phrase', text: '  A casa guardava a forma das vozes.  ', source: '', meaning: '' },
      now
    )
    expect(fragment).toEqual({
      id: expect.any(String),
      kind: 'phrase',
      title: '',
      text: 'A casa guardava a forma das vozes.',
      source: '',
      meaning: '',
      tagIds: [],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    })
    expect(listCommonplace(libraryDir)).toEqual([fragment])
    expect(getLibraryData(libraryDir).fragments).toBe(1)
  })

  it('mantém as quebras de linha do meio (um diálogo em duas falas)', () => {
    const fragment = addFragment(libraryDir, {
      kind: 'phrase',
      text: '\n“Não dá para pegar uma tempestade emprestada.”\n“Veja só.”\n',
      source: '',
      meaning: ''
    })
    expect(fragment.text).toBe('“Não dá para pegar uma tempestade emprestada.”\n“Veja só.”')
  })

  it('fonte só na citação e significado só na palavra', () => {
    const quote = addFragment(libraryDir, { kind: 'quote', text: 'A esperança…', source: ' Emily Dickinson ', meaning: 'x' })
    const word = addFragment(libraryDir, { kind: 'word', text: 'petricor', source: 'x', meaning: 'cheiro de chuva' })
    const music = addFragment(libraryDir, { kind: 'music', text: 'Violoncelo, três notas.', source: 'x', meaning: 'x' })
    expect([quote.source, quote.meaning]).toEqual(['Emily Dickinson', ''])
    expect([word.source, word.meaning]).toEqual(['', 'cheiro de chuva'])
    expect([music.source, music.meaning]).toEqual(['', ''])
  })

  it('recusa texto vazio e tipo desconhecido', () => {
    const blank = { kind: 'phrase', text: '   \n ', source: '', meaning: '' }
    expect(() => addFragment(libraryDir, blank)).toThrow('Escreva alguma coisa')
    const image = { kind: 'image', text: 'porto ao entardecer', source: '', meaning: '' }
    expect(() => addFragment(libraryDir, image)).toThrow(LibraryDataError)
    expect(() => addFragment(libraryDir, null)).toThrow(LibraryDataError)
    expect(listCommonplace(libraryDir)).toEqual([])
  })

  it('lista os mais novos primeiro e deixa de fora os da lixeira', () => {
    const first = addFragment(libraryDir, phrase('Primeira.'), new Date('2026-09-01T10:00:00Z'))
    const second = addFragment(libraryDir, phrase('Segunda.'), new Date('2026-09-02T10:00:00Z'))
    // Mesmo instante: o último gravado vem antes.
    const third = addFragment(libraryDir, phrase('Terceira.'), new Date('2026-09-02T10:00:00Z'))
    insertRows(`
      INSERT INTO fragment (id, kind, text, created_at, updated_at, deleted_at)
      VALUES ('f-lixo', 'phrase', 'Excluída.', '2026-09-03T10:00:00Z', 'x', 'x')
    `)
    expect(listCommonplace(libraryDir).map((fragment) => fragment.id)).toEqual([third.id, second.id, first.id])
  })

  it('editar muda o texto e o tipo; a data de criação (e o lugar no mural) fica', () => {
    const created = new Date('2026-09-01T10:00:00Z')
    const edited = new Date('2026-10-08T18:00:00Z')
    const older = addFragment(libraryDir, phrase('Mais antiga.'), new Date('2026-08-01T10:00:00Z'))
    const fragment = addFragment(libraryDir, phrase('A esperança é a coisa com penas.'), created)
    const newer = addFragment(libraryDir, phrase('Mais nova.'), new Date('2026-09-02T10:00:00Z'))

    const saved = editFragment(
      libraryDir,
      fragment.id,
      { kind: 'quote', text: ' A esperança é a coisa com penas. ', source: 'Emily Dickinson', meaning: 'x' },
      edited
    )
    expect(saved).toEqual({
      ...fragment,
      kind: 'quote',
      source: 'Emily Dickinson',
      updatedAt: edited.toISOString()
    })
    expect(listCommonplace(libraryDir).map((item) => item.id)).toEqual([newer.id, fragment.id, older.id])

    // De volta a frase: a fonte sai (só a citação tem fonte).
    const back = editFragment(libraryDir, fragment.id, { ...phrase(saved.text), source: 'Emily Dickinson' })
    expect([back.kind, back.source]).toEqual(['phrase', ''])
  })

  it('editar recusa texto vazio e fragmento que não existe ou está na lixeira', () => {
    const fragment = addFragment(libraryDir, phrase('Mapas são promessas.'))
    expect(() => editFragment(libraryDir, fragment.id, phrase('  '))).toThrow('Escreva alguma coisa')
    expect(listCommonplace(libraryDir)[0]?.text).toBe('Mapas são promessas.')
    expect(() => editFragment(libraryDir, 'nao-existe', phrase('Outra.'))).toThrow(LibraryDataError)
    expect(() => editFragment(libraryDir, '', phrase('Outra.'))).toThrow(LibraryDataError)
    trashFragment(libraryDir, fragment.id)
    expect(() => editFragment(libraryDir, fragment.id, phrase('Outra.'))).toThrow('não encontrado')
  })

  it('excluir tira do mural e da contagem; Desfazer devolve ao mesmo lugar', () => {
    const first = addFragment(libraryDir, phrase('Primeira.'), new Date('2026-09-01T10:00:00Z'))
    const second = addFragment(libraryDir, phrase('Segunda.'), new Date('2026-09-02T10:00:00Z'))
    const third = addFragment(libraryDir, phrase('Terceira.'), new Date('2026-09-03T10:00:00Z'))

    const deletedAt = trashFragment(libraryDir, second.id, new Date('2026-10-08T18:00:00Z'))
    expect(deletedAt).toBe('2026-10-08T18:00:00.000Z')
    expect(listCommonplace(libraryDir).map((item) => item.id)).toEqual([third.id, first.id])
    expect(getLibraryData(libraryDir).fragments).toBe(2)
    expect(() => trashFragment(libraryDir, second.id)).toThrow(LibraryDataError) // já está na lixeira

    restoreFragment(libraryDir, second.id, deletedAt)
    expect(listCommonplace(libraryDir).map((item) => item.id)).toEqual([third.id, second.id, first.id])
    expect(getLibraryData(libraryDir).fragments).toBe(3)
  })

  it('Desfazer só vale para aquela exclusão (mesma data)', () => {
    const fragment = addFragment(libraryDir, phrase('Um farol.'))
    expect(() => restoreFragment(libraryDir, fragment.id, '2026-10-08T18:00:00.000Z')).toThrow('não está mais na lixeira')
    const deletedAt = trashFragment(libraryDir, fragment.id)
    expect(() => restoreFragment(libraryDir, fragment.id, '2020-01-01T00:00:00.000Z')).toThrow(LibraryDataError)
    expect(() => restoreFragment(libraryDir, fragment.id, null)).toThrow(LibraryDataError)
    restoreFragment(libraryDir, fragment.id, deletedAt)
    expect(() => restoreFragment(libraryDir, fragment.id, deletedAt)).toThrow('não está mais na lixeira')
  })
})

describe('Commonplace: humores de antes (ajuste 4)', () => {
  it('banco da versão 1 (com fragmentos) abre nas versões novas, com cópia de segurança antes', () => {
    // Banco como o B1/C1 deixou: só a migração 1.
    const old = openLibraryFile(libraryDir, LIBRARY_MIGRATIONS.slice(0, 1))
    old.exec(`INSERT INTO fragment (id, kind, text, created_at, updated_at) VALUES ('f1', 'phrase', 'Antigo.', 'x', 'x')`)
    old.close()

    expect(listCommonplace(libraryDir)).toEqual([expect.objectContaining({ id: 'f1', text: 'Antigo.' })])
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith(`antes-da-versao-${LIBRARY_MIGRATIONS.length}.inkbound`))).toBe(true)
  })

  it('os humores que já existiam ficam guardados: editar o fragmento não apaga', () => {
    const fragment = addFragment(libraryDir, phrase('Mapas.'))
    insertRows(`
      INSERT INTO mood (id, name, created_at) VALUES (1, 'mar', 'x');
      INSERT INTO fragment_mood (fragment_id, mood_id, position) VALUES ('${fragment.id}', 1, 0);
    `)
    // Um pedido antigo, ainda com humores, também não muda nada neles.
    editFragment(libraryDir, fragment.id, { ...phrase('Mapas mentem.'), moods: ['outro'] })
    const db = openLibraryFile(libraryDir)
    try {
      expect(db.prepare('SELECT fragment_id AS id, mood_id AS mood FROM fragment_mood').all()).toEqual([
        { id: fragment.id, mood: 1 }
      ])
      expect(db.prepare('SELECT name FROM mood').all()).toEqual([{ name: 'mar' }])
    } finally {
      db.close()
    }
  })
})

describe('Stories Board: o quadro', () => {
  it('prega uma seed e devolve como ficou gravada', () => {
    const now = new Date('2026-10-29T15:00:00.000Z')
    const seed = addSeed(
      libraryDir,
      { title: '  O Faroleiro ', premise: ' Um faroleiro recebe cartas endereçadas ao mar. ', size: 'short' },
      now
    )
    expect(seed).toEqual({
      id: expect.any(String),
      number: 1,
      title: 'O Faroleiro',
      premise: 'Um faroleiro recebe cartas endereçadas ao mar.',
      inspiration: '',
      size: 'short',
      fragments: [],
      story: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    })
    expect(listSeedBoard(libraryDir)).toEqual([seed])
    expect(getLibraryData(libraryDir).seeds).toBe(1)
  })

  it('cada quest nova ganha o próximo número; um número nunca é reaproveitado', () => {
    const first = addSeed(libraryDir, idea('Primeira.'))
    const second = addSeed(libraryDir, idea('Segunda.'))
    const third = addSeed(libraryDir, idea('Terceira.'))
    expect([first.number, second.number, third.number]).toEqual([1, 2, 3])

    // A nº 3 vai para a lixeira: a próxima é a nº 4, e a 3 volta com o mesmo número.
    const deletedAt = trashSeed(libraryDir, third.id)
    expect(addSeed(libraryDir, idea('Quarta.')).number).toBe(4)
    restoreSeed(libraryDir, third.id, deletedAt)
    expect(listSeedBoard(libraryDir).map((item) => item.number).sort()).toEqual([1, 2, 3, 4])

    // Editar não muda o número.
    expect(editSeed(libraryDir, first.id, idea('Primeira, editada.')).number).toBe(1)
  })

  it('banco da versão 5 numera as quests que já existem pela data em que foram pregadas', () => {
    const old = openLibraryFile(libraryDir, LIBRARY_MIGRATIONS.slice(0, 5))
    old.exec(`
      INSERT INTO seed (id, premise, created_at, updated_at) VALUES ('c', 'Terceira.', '2026-10-03T10:00:00.000Z', 'x');
      INSERT INTO seed (id, premise, created_at, updated_at, deleted_at) VALUES ('a', 'Primeira, na lixeira.', '2026-10-01T10:00:00.000Z', 'x', 'x');
      INSERT INTO seed (id, premise, created_at, updated_at) VALUES ('b', 'Segunda.', '2026-10-02T10:00:00.000Z', 'x');
    `)
    old.close()

    expect(listSeedBoard(libraryDir).map((item) => [item.id, item.number])).toEqual([
      ['b', 2],
      ['c', 3]
    ])
    // A da lixeira guardou o nº 1: a próxima quest é a nº 4.
    expect(addSeed(libraryDir, idea('Quarta.')).number).toBe(4)
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith(`antes-da-versao-${LIBRARY_MIGRATIONS.length}.inkbound`))).toBe(true)
  })

  it('a ideia não tem limite de tamanho (os espaços das pontas saem)', () => {
    expect(addSeed(libraryDir, idea(` ${'a'.repeat(5000)} `)).premise).toHaveLength(5000)
    const seed = addSeed(libraryDir, idea('Curta.'))
    expect(editSeed(libraryDir, seed.id, idea('b'.repeat(5000))).premise).toHaveLength(5000)
  })

  it('título é opcional e o tamanho pode ficar para depois ("ainda não sei")', () => {
    const seed = addSeed(libraryDir, idea('A última encadernadora.', { size: null }))
    expect([seed.title, seed.size]).toEqual(['', null])
  })

  it('recusa ideia vazia e tamanho desconhecido', () => {
    expect(() => addSeed(libraryDir, idea('   '))).toThrow('Escreva a ideia')
    expect(() => addSeed(libraryDir, idea('Uma ideia.', { size: 'epic' }))).toThrow(LibraryDataError)
    expect(() => addSeed(libraryDir, null)).toThrow(LibraryDataError)
    expect(listSeedBoard(libraryDir)).toEqual([])
  })

  it('ordem: pelo número (as novas no fim); sem lixeira nem promovidas', () => {
    const first = addSeed(libraryDir, idea('Primeira.'), new Date('2026-10-01T10:00:00Z'))
    const second = addSeed(libraryDir, idea('Segunda.'), new Date('2026-10-02T10:00:00Z'))
    const third = addSeed(libraryDir, idea('Terceira.'), new Date('2026-10-03T10:00:00Z'))
    insertRows(`
      INSERT INTO seed (id, premise, created_at, updated_at, deleted_at) VALUES ('s-lixo', 'Na lixeira.', 'x', 'x', 'x');
      INSERT INTO seed (id, premise, created_at, updated_at, promoted_at) VALUES ('s-livro', 'Virou livro.', 'x', 'x', 'x');
    `)
    expect(listSeedBoard(libraryDir).map((seed) => seed.id)).toEqual([first.id, second.id, third.id])
  })

  it('banco da versão 2 (com seeds) abre nas versões novas, com cópia de segurança antes', () => {
    const old = openLibraryFile(libraryDir, LIBRARY_MIGRATIONS.slice(0, 2))
    old.exec(`INSERT INTO seed (id, premise, created_at, updated_at) VALUES ('s1', 'Antiga.', 'x', 'x')`)
    old.close()

    expect(listSeedBoard(libraryDir)).toEqual([expect.objectContaining({ id: 's1', size: null })])
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith(`antes-da-versao-${LIBRARY_MIGRATIONS.length}.inkbound`))).toBe(true)
  })

  it('migração 8: o pull sai do arquivo (também das quests antigas) e a inspiração entra vazia', () => {
    const old = openLibraryFile(libraryDir, LIBRARY_MIGRATIONS.slice(0, 7))
    old.exec(`
      INSERT INTO seed (id, number, title, premise, size, pull, created_at, updated_at)
      VALUES ('s1', 1, 'O Faroleiro', 'Um faroleiro recebe cartas.', 'short', 3, '2026-10-01T10:00:00.000Z', 'x');
    `)
    old.close()

    expect(listSeedBoard(libraryDir)).toEqual([
      expect.objectContaining({ id: 's1', number: 1, title: 'O Faroleiro', premise: 'Um faroleiro recebe cartas.', size: 'short', inspiration: '' })
    ])
    const db = openLibraryFile(libraryDir)
    try {
      const columns = (db.prepare('PRAGMA table_info(seed)').all() as { name: string }[]).map((column) => column.name)
      expect(columns).toContain('inspiration')
      expect(columns).not.toContain('pull')
    } finally {
      db.close()
    }
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith(`antes-da-versao-${LIBRARY_MIGRATIONS.length}.inkbound`))).toBe(true)
  })

  it('a inspiração é opcional e guardada sem os espaços das pontas', () => {
    const withIt = addSeed(libraryDir, idea('Uma ponte na neblina.', { inspiration: '  Holocene — Bon Iver ' }))
    const without = addSeed(libraryDir, idea('Um relojoeiro.'))
    expect(withIt.inspiration).toBe('Holocene — Bon Iver')
    expect(without.inspiration).toBe('')
    expect(editSeed(libraryDir, withIt.id, idea('Uma ponte na neblina.', { inspiration: 'Uma cena no ônibus' })).inspiration).toBe(
      'Uma cena no ônibus'
    )
  })

  it('várias inspirações: uma por linha, sem as vazias nem os espaços (ajuste 28)', () => {
    const seed = addSeed(
      libraryDir,
      idea('Uma ponte na neblina.', { inspiration: ' Full Bloom (Ahn Ye-eun) \n\n  Uma cena no ônibus\r\n \n' })
    )
    expect(seed.inspiration).toBe('Full Bloom (Ahn Ye-eun)\nUma cena no ônibus')
    expect(addSeed(libraryDir, idea('Um relojoeiro.', { inspiration: ' \n \n' })).inspiration).toBe('')
  })
})

describe('Stories Board: editar e excluir', () => {
  it('editar muda ideia, título e tamanho; a data de criação e o número ficam', () => {
    const created = new Date('2026-10-01T10:00:00Z')
    const edited = new Date('2026-10-29T18:00:00Z')
    const seed = addSeed(libraryDir, idea('Um faroleiro.'), created)
    const saved = editSeed(
      libraryDir,
      seed.id,
      { title: ' O Faroleiro ', premise: 'Um faroleiro recebe cartas do mar.', size: null },
      edited
    )
    expect(saved).toEqual({
      ...seed,
      title: 'O Faroleiro',
      premise: 'Um faroleiro recebe cartas do mar.',
      size: null,
      updatedAt: edited.toISOString()
    })
  })

  it('os humores de antes ficam guardados: editar a quest não apaga (ajuste 4)', () => {
    const seed = addSeed(libraryDir, idea('Um faroleiro.'))
    insertRows(`
      INSERT INTO mood (id, name, created_at) VALUES (1, 'mar', 'x');
      INSERT INTO seed_mood (seed_id, mood_id, position) VALUES ('${seed.id}', 1, 0);
    `)
    // Um pedido antigo, ainda com pull e humores, também não muda nada neles.
    editSeed(libraryDir, seed.id, idea('Um faroleiro e o mar.', { pull: 1, moods: ['outro'] }))
    const db = openLibraryFile(libraryDir)
    try {
      expect(db.prepare('SELECT mood_id AS mood FROM seed_mood').all()).toEqual([{ mood: 1 }])
    } finally {
      db.close()
    }
  })

  it('uma quest nova não cria humores (um pedido antigo com pull e humores é ignorado)', () => {
    addSeed(libraryDir, idea('Uma ideia.', { pull: 3, moods: ['mar'] }))
    const db = openLibraryFile(libraryDir)
    try {
      expect(db.prepare('SELECT count(*) AS total FROM seed_mood').get()).toEqual({ total: 0 })
      expect(db.prepare('SELECT count(*) AS total FROM mood').get()).toEqual({ total: 0 })
    } finally {
      db.close()
    }
  })

  it('editar recusa ideia vazia e seed que não está no quadro', () => {
    const seed = addSeed(libraryDir, idea('Uma ideia.'))
    expect(() => editSeed(libraryDir, seed.id, idea('  '))).toThrow('Escreva a ideia')
    expect(() => editSeed(libraryDir, 'nao-existe', idea('Outra.'))).toThrow('Quest não encontrada')
    expect(() => editSeed(libraryDir, '', idea('Outra.'))).toThrow(LibraryDataError)
    insertRows(`INSERT INTO seed (id, premise, created_at, updated_at, promoted_at) VALUES ('s-livro', 'Virou livro.', 'x', 'x', 'x')`)
    expect(() => editSeed(libraryDir, 's-livro', idea('Outra.'))).toThrow('Quest não encontrada')
  })

  it('excluir tira do quadro e da contagem; o Desfazer devolve', () => {
    const seed = addSeed(libraryDir, idea('Um faroleiro.'))
    const deletedAt = trashSeed(libraryDir, seed.id, new Date('2026-10-29T18:00:00Z'))
    expect(deletedAt).toBe('2026-10-29T18:00:00.000Z')
    expect(listSeedBoard(libraryDir)).toEqual([])
    expect(getLibraryData(libraryDir)).toMatchObject({ seeds: 0 })
    expect(() => trashSeed(libraryDir, seed.id)).toThrow(LibraryDataError) // já está na lixeira

    restoreSeed(libraryDir, seed.id, deletedAt)
    expect(listSeedBoard(libraryDir)).toEqual([expect.objectContaining({ id: seed.id })])
    expect(getLibraryData(libraryDir).seeds).toBe(1)
  })

  it('o Desfazer só vale para aquela exclusão (mesma data)', () => {
    const seed = addSeed(libraryDir, idea('Uma ideia.'))
    const deletedAt = trashSeed(libraryDir, seed.id)
    expect(() => restoreSeed(libraryDir, seed.id, '2020-01-01T00:00:00.000Z')).toThrow('não está mais na lixeira')
    expect(() => restoreSeed(libraryDir, seed.id, null)).toThrow(LibraryDataError)
    restoreSeed(libraryDir, seed.id, deletedAt)
    expect(() => restoreSeed(libraryDir, seed.id, deletedAt)).toThrow('não está mais na lixeira')
  })
})

describe('Stories Board: fragmentos anexados', () => {
  it('a seed nasce com fragmentos anexados, na ordem, sem repetir', () => {
    const word = addFragment(libraryDir, { kind: 'word', text: 'petricor', source: '', meaning: 'cheiro de chuva' })
    const quote = addFragment(libraryDir, { kind: 'quote', text: 'Mapas mentem.', source: 'Anônimo', meaning: '' })
    const seed = addSeed(libraryDir, idea('Duas irmãs e um mapa.', { fragmentIds: [quote.id, word.id, quote.id] }))
    expect(seed.fragments).toEqual([
      { id: quote.id, kind: 'quote', text: 'Mapas mentem.', source: 'Anônimo', meaning: '' },
      { id: word.id, kind: 'word', text: 'petricor', source: '', meaning: 'cheiro de chuva' }
    ])
    expect(listSeedBoard(libraryDir)[0]?.fragments.map((fragment) => fragment.id)).toEqual([quote.id, word.id])
    // O fragmento continua no Commonplace (anexar é só uma ligação).
    expect(listCommonplace(libraryDir)).toHaveLength(2)
  })

  it('recusa fragmento que não existe, sem gravar nada pela metade', () => {
    expect(() => addSeed(libraryDir, idea('Uma ideia.', { fragmentIds: ['nao-existe'] }))).toThrow(
      'não está mais no Commonplace'
    )
    expect(listSeedBoard(libraryDir)).toEqual([])
  })

  it('fragmento na lixeira some da seed; o Desfazer devolve (mesmo se a seed foi editada nesse meio-tempo)', () => {
    const one = addFragment(libraryDir, phrase('Um.'))
    const two = addFragment(libraryDir, phrase('Dois.'))
    const seed = addSeed(libraryDir, idea('Uma ideia.', { fragmentIds: [one.id, two.id] }))
    const deletedAt = trashFragment(libraryDir, one.id)
    expect(listSeedBoard(libraryDir)[0]?.fragments.map((fragment) => fragment.id)).toEqual([two.id])

    // A tela só conhece os fragmentos visíveis: editar manda só o "dois".
    editSeed(libraryDir, seed.id, idea('Uma ideia, editada.', { fragmentIds: [two.id] }))
    restoreFragment(libraryDir, one.id, deletedAt)
    expect(listSeedBoard(libraryDir)[0]?.fragments.map((fragment) => fragment.id).sort()).toEqual([one.id, two.id].sort())
  })

  it('editar troca os fragmentos anexados', () => {
    const one = addFragment(libraryDir, phrase('Um.'))
    const two = addFragment(libraryDir, phrase('Dois.'))
    const seed = addSeed(libraryDir, idea('Uma ideia.', { fragmentIds: [one.id] }))
    expect(editSeed(libraryDir, seed.id, idea('Uma ideia.', { fragmentIds: [two.id] })).fragments.map((f) => f.id)).toEqual([
      two.id
    ])
    expect(editSeed(libraryDir, seed.id, idea('Uma ideia.')).fragments).toEqual([])
  })
})

describe('Stories Board: o conto ("Pegue essa quest")', () => {
  const doc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })

  it('a primeira vez aceita a quest: conto vazio, em português, com a data de agora', () => {
    const seed = addSeed(libraryDir, idea('Um faroleiro recebe cartas endereçadas ao mar.'))
    const taken = new Date('2026-11-05T10:00:00.000Z')
    const { seed: opened, story } = openSeedStory(libraryDir, seed.id, taken)
    expect(story).toEqual({
      seedId: seed.id,
      language: 'pt-BR',
      title: '',
      doc: null,
      wordCount: 0,
      takenAt: taken.toISOString(),
      updatedAt: taken.toISOString()
    })
    expect(opened.story).toEqual({ wordCount: 0, takenAt: taken.toISOString() })
    // O papel continua no quadro, agora com o resumo do conto.
    expect(listSeedBoard(libraryDir).map((item) => item.story)).toEqual([{ wordCount: 0, takenAt: taken.toISOString() }])
  })

  it('abrir de novo não cria outro conto nem muda a data da quest', () => {
    const seed = addSeed(libraryDir, idea('Uma ideia.'))
    const first = openSeedStory(libraryDir, seed.id, new Date('2026-11-01T10:00:00.000Z')).story
    const again = openSeedStory(libraryDir, seed.id, new Date('2026-11-05T10:00:00.000Z')).story
    expect(again.takenAt).toBe(first.takenAt)
  })

  it('salva o texto e conta as palavras; o papel mostra as palavras', () => {
    const seed = addSeed(libraryDir, idea('Uma ideia.'))
    openSeedStory(libraryDir, seed.id)
    expect(saveSeedStoryText(libraryDir, seed.id, doc('A primeira carta chegou numa terça.'))).toBe(6)
    const { story } = openSeedStory(libraryDir, seed.id)
    expect(story.doc).toEqual(doc('A primeira carta chegou numa terça.'))
    expect(story.wordCount).toBe(6)
    expect(listSeedBoard(libraryDir)[0]!.story?.wordCount).toBe(6)
  })

  it('salva título (sem espaços nas pontas) e idioma; recusa idioma desconhecido', () => {
    const seed = addSeed(libraryDir, idea('Uma ideia.'))
    openSeedStory(libraryDir, seed.id)
    saveSeedStoryDetails(libraryDir, seed.id, { title: '  O Faroleiro ', language: 'en-US' })
    const { story } = openSeedStory(libraryDir, seed.id)
    expect([story.title, story.language]).toEqual(['O Faroleiro', 'en-US'])
    expect(() => saveSeedStoryDetails(libraryDir, seed.id, { title: '', language: 'fr-FR' })).toThrow(LibraryDataError)
  })

  it('recusa texto fora do formato do editor e conto que não existe', () => {
    const seed = addSeed(libraryDir, idea('Uma ideia.'))
    expect(() => saveSeedStoryText(libraryDir, seed.id, doc('sem quest ainda'))).toThrow(LibraryDataError)
    openSeedStory(libraryDir, seed.id)
    expect(() => saveSeedStoryText(libraryDir, seed.id, { type: 'paragraph' })).toThrow(LibraryDataError)
  })

  it('seed fora do quadro (na lixeira) não abre conto; o Desfazer traz a seed com o conto', () => {
    const seed = addSeed(libraryDir, idea('Uma ideia.'))
    openSeedStory(libraryDir, seed.id)
    saveSeedStoryText(libraryDir, seed.id, doc('Texto que não pode sumir.'))
    const deletedAt = trashSeed(libraryDir, seed.id)
    expect(() => openSeedStory(libraryDir, seed.id)).toThrow(LibraryDataError)
    restoreSeed(libraryDir, seed.id, deletedAt)
    expect(openSeedStory(libraryDir, seed.id).story.doc).toEqual(doc('Texto que não pode sumir.'))
  })

  it('conto danificado vira erro, nunca página vazia', () => {
    const seed = addSeed(libraryDir, idea('Uma ideia.'))
    openSeedStory(libraryDir, seed.id)
    insertRows(`UPDATE seed_story SET body = '{isto não é json' WHERE seed_id = '${seed.id}'`)
    expect(() => openSeedStory(libraryDir, seed.id)).toThrow(/danificado/)
  })

  it('banco da versão 4 (com seeds) ganha a tabela dos contos, com cópia de segurança antes', () => {
    const old = openLibraryFile(libraryDir, LIBRARY_MIGRATIONS.slice(0, 4))
    old.exec(
      `INSERT INTO seed (id, premise, created_at, updated_at) VALUES ('s1', 'Uma seed antiga.', 'x', 'x')`
    )
    old.close()
    expect(listSeedBoard(libraryDir).map((item) => [item.premise, item.story])).toEqual([['Uma seed antiga.', null]])
    expect(openSeedStory(libraryDir, 's1').story.doc).toBeNull()
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith(`antes-da-versao-${LIBRARY_MIGRATIONS.length}.inkbound`))).toBe(true)
  })
})

describe('Stories Board: promover a livro', () => {
  const doc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
  const italic = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text, marks: [{ type: 'italic' }] }] })

  function bookInfo(folderName: string) {
    return withBook(libraryDir, folderName, (_db, book) => book)
  }

  it('cria o livro com o título e o idioma do conto e todo o conteúdo no Brainstorm; a seed sai do quadro', () => {
    const quote = addFragment(libraryDir, { kind: 'quote', text: 'Você não abre a correspondência do mar.', source: 'Oren', meaning: '' })
    const seed = addSeed(libraryDir, idea('Um faroleiro recebe cartas endereçadas ao mar.', { fragmentIds: [quote.id] }))
    openSeedStory(libraryDir, seed.id)
    saveSeedStoryText(libraryDir, seed.id, doc('A primeira carta chegou numa terça.'))
    saveSeedStoryDetails(libraryDir, seed.id, { title: 'O Faroleiro', language: 'en-US' })

    const promoted = promoteSeedToBook(libraryDir, seed.id)

    expect(promoted).toEqual({ folderName: 'O Faroleiro', title: 'O Faroleiro' })
    const book = bookInfo(promoted.folderName)
    expect([book.title, book.genre, book.languages, book.coverColor]).toEqual([
      'O Faroleiro',
      '',
      ['en-US'],
      'clay'
    ])
    expect(getBookBrainstorm(libraryDir, promoted.folderName).doc).toEqual({
      type: 'doc',
      content: [
        italic('Ideia: Um faroleiro recebe cartas endereçadas ao mar.'),
        italic('Fragmento: Você não abre a correspondência do mar. — Oren'),
        doc('A primeira carta chegou numa terça.').content[0]
      ]
    })
    // O Manuscrito começa vazio, como em todo livro.
    expect(getBookOverview(libraryDir, promoted.folderName).stats.chapters).toBe(0)
    // A seed sai do quadro (e da contagem); o fragmento continua no Commonplace.
    expect(listSeedBoard(libraryDir)).toEqual([])
    expect(getLibraryData(libraryDir).seeds).toBe(0)
    expect(listCommonplace(libraryDir).map((fragment) => fragment.id)).toEqual([quote.id])
  })

  it('sem título no conto, usa o da seed; sem nenhum, "Sem título" (e nomes repetidos ganham "(2)")', () => {
    const titled = addSeed(libraryDir, idea('Duas irmãs e um mapa.', { title: 'O Mapa Mentiroso' }))
    openSeedStory(libraryDir, titled.id)
    expect(promoteSeedToBook(libraryDir, titled.id).title).toBe('O Mapa Mentiroso')

    const first = addSeed(libraryDir, idea('Uma ideia.'))
    const second = addSeed(libraryDir, idea('Outra ideia.'))
    openSeedStory(libraryDir, first.id)
    openSeedStory(libraryDir, second.id)
    expect(promoteSeedToBook(libraryDir, first.id)).toEqual({ folderName: 'Sem título', title: 'Sem título' })
    expect(promoteSeedToBook(libraryDir, second.id)).toEqual({ folderName: 'Sem título (2)', title: 'Sem título' })
  })

  it('seed fora do quadro ou conto danificado: recusa sem criar livro nenhum', () => {
    const trashed = addSeed(libraryDir, idea('Uma ideia.'))
    openSeedStory(libraryDir, trashed.id)
    trashSeed(libraryDir, trashed.id)
    expect(() => promoteSeedToBook(libraryDir, trashed.id)).toThrow(LibraryDataError)

    const damaged = addSeed(libraryDir, idea('Outra ideia.'))
    openSeedStory(libraryDir, damaged.id)
    insertRows(`UPDATE seed_story SET body = '{isto não é json' WHERE seed_id = '${damaged.id}'`)
    expect(() => promoteSeedToBook(libraryDir, damaged.id)).toThrow(/danificado/)

    expect(listBooks(libraryDir)).toEqual([])
    expect(listSeedBoard(libraryDir).map((seed) => seed.id)).toEqual([damaged.id])
  })

  it('não dá para promover a mesma seed duas vezes', () => {
    const seed = addSeed(libraryDir, idea('Uma ideia.'))
    openSeedStory(libraryDir, seed.id)
    promoteSeedToBook(libraryDir, seed.id)
    expect(() => promoteSeedToBook(libraryDir, seed.id)).toThrow(LibraryDataError)
    expect(listBooks(libraryDir)).toHaveLength(1)
  })
})

// Um pedido de seed, como a tela manda (tamanho "conto", se não disser outra coisa).
function idea(premise: string, changes: Record<string, unknown> = {}) {
  return { title: '', premise, size: 'short', fragmentIds: [], ...changes }
}

describe('dias de escrita (a semana do Início)', () => {
  const doc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
  // Datas no relógio do computador (como o app usa): 8 de dezembro de 2026, às 10h.
  const today = new Date(2026, 11, 8, 10)

  it('os últimos 7 dias terminam hoje e atravessam a virada do mês e do ano', () => {
    expect(lastSevenDays(new Date(2027, 0, 3, 9))).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03'
    ])
  })

  it('começa vazia; salvar texto de livro ou de conto marca o dia, uma vez só', () => {
    const empty = writingWeek(libraryDir, today)
    expect(empty).toHaveLength(7)
    expect(empty.at(-1)).toEqual({ date: '2026-12-08', wrote: false })
    expect(empty.some((day) => day.wrote)).toBe(false)

    // Texto de um livro, duas vezes no mesmo dia (o ipc chama depois de salvar).
    noteWritingDay(libraryDir, new Date(2026, 11, 6, 22))
    noteWritingDay(libraryDir, new Date(2026, 11, 6, 23, 30))
    // Um dia antigo, fora da semana.
    noteWritingDay(libraryDir, new Date(2026, 10, 30, 9))
    // Texto de um conto do quadro.
    const seed = addSeed(libraryDir, idea('Uma ideia.'))
    openSeedStory(libraryDir, seed.id, today)
    saveSeedStoryText(libraryDir, seed.id, doc('A primeira carta.'), today)

    const week = writingWeek(libraryDir, today)
    expect(week.filter((day) => day.wrote).map((day) => day.date)).toEqual(['2026-12-06', '2026-12-08'])
  })

  it('um problema no banco da biblioteca não vira erro ao salvar o texto do livro', () => {
    noteWritingDay(libraryDir, today) // cria o banco
    writeFileSync(libraryFilePath(libraryDir), 'isto não é um banco SQLite')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() => noteWritingDay(libraryDir, today)).not.toThrow()
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('dia de escrita'))
    } finally {
      warn.mockRestore()
    }
  })
})

// Um pedido de frase, como a tela manda.
function phrase(text: string) {
  return { kind: 'phrase', text, source: '', meaning: '' }
}
