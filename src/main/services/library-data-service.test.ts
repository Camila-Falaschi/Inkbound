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
  editFragment,
  editSeed,
  getLibraryData,
  lastSevenDays,
  latestLibraryCopyAt,
  LibraryDataError,
  listCommonplace,
  listSeedBoard,
  noteWritingDay,
  openSeedStory,
  promoteSeedToBook,
  restoreFragment,
  restoreLibraryData,
  restoreSeed,
  saveSeedStoryDetails,
  saveSeedStoryText,
  trashFragment,
  trashSeed,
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
    createBook(libraryDir, { title: 'O Último Dragão', author: '', genre: '', languages: ['pt-BR'], coverColor: 'green' })
    expect(getLibraryData(libraryDir)).toEqual({ fragments: 0, seeds: 0, moods: [], moodSuggestions: [] })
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
    expect(getLibraryData(libraryDir)).toEqual({ fragments: 1, seeds: 1, moods: [], moodSuggestions: [] })
  })

  it('o banco recusa dados inválidos (tipo de fragmento, pull fora de 1–3)', () => {
    getLibraryData(libraryDir)
    expect(() =>
      insertRows(`INSERT INTO fragment (id, kind, text, created_at, updated_at) VALUES ('f', 'image', 'x', 'x', 'x')`)
    ).toThrow()
    expect(() =>
      insertRows(`INSERT INTO seed (id, premise, pull, created_at, updated_at) VALUES ('s', 'x', 4, 'x', 'x')`)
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
    expect(getLibraryData(libraryDir)).toEqual({ fragments: 0, seeds: 0, moods: [], moodSuggestions: [] })
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith('biblioteca.inkbound.danificado'))).toBe(true)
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
      text: 'A casa guardava a forma das vozes.',
      source: '',
      meaning: '',
      moods: [],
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

describe('Commonplace: humores', () => {
  it('banco da versão 1 (com fragmentos) ganha os humores, com cópia de segurança antes', () => {
    // Banco como o B1/C1 deixou: só a migração 1.
    const old = openLibraryFile(libraryDir, LIBRARY_MIGRATIONS.slice(0, 1))
    old.exec(`INSERT INTO fragment (id, kind, text, created_at, updated_at) VALUES ('f1', 'phrase', 'Antigo.', 'x', 'x')`)
    old.close()

    expect(listCommonplace(libraryDir)).toEqual([expect.objectContaining({ id: 'f1', text: 'Antigo.', moods: [] })])
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith(`antes-da-versao-${LIBRARY_MIGRATIONS.length}.inkbound`))).toBe(true)
    expect(editFragment(libraryDir, 'f1', { ...phrase('Antigo.'), moods: ['mar'] }).moods).toEqual(['mar'])
  })

  it('arruma os nomes: minúsculas, um espaço só, sem vazios nem repetidos, na ordem escrita', () => {
    const fragment = addFragment(libraryDir, {
      ...phrase('O sal nas janelas.'),
      moods: ['  Mar  Aberto ', 'saudade', '', 'MAR aberto', 'Ânimo']
    })
    expect(fragment.moods).toEqual(['mar aberto', 'saudade', 'ânimo'])
    expect(listCommonplace(libraryDir)[0]?.moods).toEqual(['mar aberto', 'saudade', 'ânimo'])
  })

  it('o mesmo humor é reaproveitado (sem duplicar) e as contagens vêm dos mais usados', () => {
    addFragment(libraryDir, { ...phrase('Um.'), moods: ['Mar'] })
    addFragment(libraryDir, { ...phrase('Dois.'), moods: ['mar', 'zelo'] })
    addFragment(libraryDir, { ...phrase('Três.'), moods: ['ânimo', 'MAR'] })
    // Empate: ordem alfabética do português ("ânimo" antes de "zelo").
    expect(getLibraryData(libraryDir).moods).toEqual([
      { name: 'mar', count: 3 },
      { name: 'ânimo', count: 1 },
      { name: 'zelo', count: 1 }
    ])
    const db = openLibraryFile(libraryDir)
    try {
      expect(db.prepare('SELECT count(*) AS total FROM mood').get()).toEqual({ total: 3 })
    } finally {
      db.close()
    }
  })

  it('editar troca a lista; humor sem fragmentos some das contagens', () => {
    const fragment = addFragment(libraryDir, { ...phrase('Mapas.'), moods: ['viagem', 'mar'] })
    const saved = editFragment(libraryDir, fragment.id, { ...phrase('Mapas.'), moods: ['mar', 'promessa'] })
    expect(saved.moods).toEqual(['mar', 'promessa'])
    expect(getLibraryData(libraryDir).moods.map((mood) => mood.name)).toEqual(['mar', 'promessa'])
    expect(editFragment(libraryDir, fragment.id, phrase('Mapas.')).moods).toEqual([])
    expect(getLibraryData(libraryDir).moods).toEqual([])
  })

  it('fragmento na lixeira não conta; o Desfazer traz os humores de volta', () => {
    const fragment = addFragment(libraryDir, { ...phrase('Um farol.'), moods: ['mar', 'saudade'] })
    const deletedAt = trashFragment(libraryDir, fragment.id)
    expect(getLibraryData(libraryDir).moods).toEqual([])
    restoreFragment(libraryDir, fragment.id, deletedAt)
    expect(listCommonplace(libraryDir)[0]?.moods).toEqual(['mar', 'saudade'])
    expect(getLibraryData(libraryDir).moods).toHaveLength(2)
  })

  it('recusa humor longo demais; ignora o que não for lista de textos', () => {
    const long = 'a'.repeat(41)
    expect(() => addFragment(libraryDir, { ...phrase('Um.'), moods: [long] })).toThrow('longo demais')
    expect(listCommonplace(libraryDir)).toEqual([]) // nada gravado pela metade
    expect(addFragment(libraryDir, { ...phrase('Dois.'), moods: 'mar' }).moods).toEqual([])
    expect(addFragment(libraryDir, { ...phrase('Três.'), moods: [42, 'mar'] }).moods).toEqual(['mar'])
  })
})

describe('Stories Board: o quadro', () => {
  it('prega uma seed e devolve como ficou gravada', () => {
    const now = new Date('2026-10-29T15:00:00.000Z')
    const seed = addSeed(
      libraryDir,
      { title: '  O Faroleiro ', premise: ' Um faroleiro recebe cartas endereçadas ao mar. ', size: 'short', pull: 3, moods: ['Mar'] },
      now
    )
    expect(seed).toEqual({
      id: expect.any(String),
      number: 1,
      title: 'O Faroleiro',
      premise: 'Um faroleiro recebe cartas endereçadas ao mar.',
      size: 'short',
      pull: 3,
      moods: ['mar'],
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
      ['c', 3],
      ['b', 2]
    ])
    // A da lixeira guardou o nº 1: a próxima quest é a nº 4.
    expect(addSeed(libraryDir, idea('Quarta.')).number).toBe(4)
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith(`antes-da-versao-${LIBRARY_MIGRATIONS.length}.inkbound`))).toBe(true)
  })

  it('a ideia pode ter até 1.500 letras (os espaços das pontas não contam)', () => {
    expect(addSeed(libraryDir, idea(` ${'a'.repeat(1500)} `)).premise).toHaveLength(1500)
    const seed = addSeed(libraryDir, idea('Curta.'))
    expect(() => editSeed(libraryDir, seed.id, idea('b'.repeat(1501)))).toThrow(LibraryDataError)
  })

  it('título é opcional e o tamanho pode ficar para depois ("ainda não sei")', () => {
    const seed = addSeed(libraryDir, idea('A última encadernadora.', { size: null }))
    expect([seed.title, seed.size]).toEqual(['', null])
  })

  it('recusa ideia vazia, tamanho desconhecido e pull fora de 1 a 3', () => {
    expect(() => addSeed(libraryDir, idea('   '))).toThrow('Escreva a ideia')
    expect(() => addSeed(libraryDir, idea('a'.repeat(1501)))).toThrow('passa de 1.500 letras')
    expect(() => addSeed(libraryDir, idea('Uma ideia.', { size: 'epic' }))).toThrow(LibraryDataError)
    expect(() => addSeed(libraryDir, idea('Uma ideia.', { pull: 0 }))).toThrow('o pull vai de 1 a 3')
    expect(() => addSeed(libraryDir, idea('Uma ideia.', { pull: 4 }))).toThrow(LibraryDataError)
    expect(() => addSeed(libraryDir, idea('Uma ideia.', { pull: 2.5 }))).toThrow(LibraryDataError)
    expect(() => addSeed(libraryDir, null)).toThrow(LibraryDataError)
    expect(listSeedBoard(libraryDir)).toEqual([])
  })

  it('ordem: as que mais puxam primeiro; no mesmo pull, as mais novas; sem lixeira nem promovidas', () => {
    const light = addSeed(libraryDir, idea('Leve.', { pull: 1 }), new Date('2026-10-01T10:00:00Z'))
    const oldStrong = addSeed(libraryDir, idea('Forte antiga.', { pull: 3 }), new Date('2026-10-02T10:00:00Z'))
    const newStrong = addSeed(libraryDir, idea('Forte nova.', { pull: 3 }), new Date('2026-10-03T10:00:00Z'))
    const medium = addSeed(libraryDir, idea('Média.', { pull: 2 }), new Date('2026-10-04T10:00:00Z'))
    insertRows(`
      INSERT INTO seed (id, premise, pull, created_at, updated_at, deleted_at) VALUES ('s-lixo', 'Na lixeira.', 3, 'x', 'x', 'x');
      INSERT INTO seed (id, premise, pull, created_at, updated_at, promoted_at) VALUES ('s-livro', 'Virou livro.', 3, 'x', 'x', 'x');
    `)
    expect(listSeedBoard(libraryDir).map((seed) => seed.id)).toEqual([newStrong.id, oldStrong.id, medium.id, light.id])
  })

  it('humores das seeds entram nas sugestões, mas não na seção HUMORES (que filtra o mural)', () => {
    addFragment(libraryDir, { ...phrase('O sal nas janelas.'), moods: ['mar'] })
    addSeed(libraryDir, idea('Um faroleiro.', { moods: ['mar', 'saudade'] }))
    addSeed(libraryDir, idea('Uma encadernadora.', { moods: ['saudade'] }))
    const data = getLibraryData(libraryDir)
    expect(data.moods).toEqual([{ name: 'mar', count: 1 }])
    expect(data.moodSuggestions).toEqual(['mar', 'saudade'])
    // O humor é o mesmo para fragmentos e seeds: nada duplicado.
    const db = openLibraryFile(libraryDir)
    try {
      expect(db.prepare('SELECT count(*) AS total FROM mood').get()).toEqual({ total: 2 })
    } finally {
      db.close()
    }
  })

  it('banco da versão 2 (com seeds) ganha os humores das seeds, com cópia de segurança antes', () => {
    const old = openLibraryFile(libraryDir, LIBRARY_MIGRATIONS.slice(0, 2))
    old.exec(`INSERT INTO seed (id, premise, created_at, updated_at) VALUES ('s1', 'Antiga.', 'x', 'x')`)
    old.close()

    expect(listSeedBoard(libraryDir)).toEqual([expect.objectContaining({ id: 's1', pull: 2, size: null, moods: [] })])
    const safety = readdirSync(join(libraryDir, LIBRARY_DIR_NAME, SAFETY_DIR_NAME))
    expect(safety.some((name) => name.endsWith(`antes-da-versao-${LIBRARY_MIGRATIONS.length}.inkbound`))).toBe(true)
  })
})

describe('Stories Board: editar e excluir', () => {
  it('editar muda ideia, título, tamanho, pull e humores; a data de criação fica', () => {
    const created = new Date('2026-10-01T10:00:00Z')
    const edited = new Date('2026-10-29T18:00:00Z')
    const seed = addSeed(libraryDir, idea('Um faroleiro.', { moods: ['mar'] }), created)
    const saved = editSeed(
      libraryDir,
      seed.id,
      { title: ' O Faroleiro ', premise: 'Um faroleiro recebe cartas do mar.', size: null, pull: 3, moods: ['saudade'] },
      edited
    )
    expect(saved).toEqual({
      ...seed,
      title: 'O Faroleiro',
      premise: 'Um faroleiro recebe cartas do mar.',
      size: null,
      pull: 3,
      moods: ['saudade'],
      updatedAt: edited.toISOString()
    })
    expect(getLibraryData(libraryDir).moodSuggestions).toEqual(['saudade']) // "mar" ficou sem uso
  })

  it('mudar o pull muda o lugar no quadro', () => {
    const first = addSeed(libraryDir, idea('Primeira.', { pull: 3 }), new Date('2026-10-01T10:00:00Z'))
    const second = addSeed(libraryDir, idea('Segunda.', { pull: 2 }), new Date('2026-10-02T10:00:00Z'))
    expect(listSeedBoard(libraryDir).map((seed) => seed.id)).toEqual([first.id, second.id])
    editSeed(libraryDir, second.id, idea('Segunda.', { pull: 3 }))
    expect(listSeedBoard(libraryDir).map((seed) => seed.id)).toEqual([second.id, first.id])
  })

  it('editar recusa ideia vazia e seed que não está no quadro', () => {
    const seed = addSeed(libraryDir, idea('Uma ideia.'))
    expect(() => editSeed(libraryDir, seed.id, idea('  '))).toThrow('Escreva a ideia')
    expect(() => editSeed(libraryDir, 'nao-existe', idea('Outra.'))).toThrow('Quest não encontrada')
    expect(() => editSeed(libraryDir, '', idea('Outra.'))).toThrow(LibraryDataError)
    insertRows(`INSERT INTO seed (id, premise, created_at, updated_at, promoted_at) VALUES ('s-livro', 'Virou livro.', 'x', 'x', 'x')`)
    expect(() => editSeed(libraryDir, 's-livro', idea('Outra.'))).toThrow('Quest não encontrada')
  })

  it('excluir tira do quadro e da contagem; o Desfazer devolve (com os humores)', () => {
    const seed = addSeed(libraryDir, idea('Um faroleiro.', { moods: ['mar'] }))
    const deletedAt = trashSeed(libraryDir, seed.id, new Date('2026-10-29T18:00:00Z'))
    expect(deletedAt).toBe('2026-10-29T18:00:00.000Z')
    expect(listSeedBoard(libraryDir)).toEqual([])
    expect(getLibraryData(libraryDir)).toMatchObject({ seeds: 0, moodSuggestions: [] })
    expect(() => trashSeed(libraryDir, seed.id)).toThrow(LibraryDataError) // já está na lixeira

    restoreSeed(libraryDir, seed.id, deletedAt)
    expect(listSeedBoard(libraryDir)).toEqual([expect.objectContaining({ id: seed.id, moods: ['mar'] })])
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
    const word = addFragment(libraryDir, { kind: 'word', text: 'petricor', source: '', meaning: 'cheiro de chuva', moods: [] })
    const quote = addFragment(libraryDir, { kind: 'quote', text: 'Mapas mentem.', source: 'Anônimo', meaning: '', moods: [] })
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

// Um pedido de seed, como a tela manda (pull 2 e tamanho "conto", se não disser outra coisa).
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
    expect([book.title, book.author, book.genre, book.languages, book.coverColor]).toEqual([
      'O Faroleiro',
      '',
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

function idea(premise: string, changes: Record<string, unknown> = {}) {
  return { title: '', premise, size: 'short', pull: 2, moods: [], fragmentIds: [], ...changes }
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
