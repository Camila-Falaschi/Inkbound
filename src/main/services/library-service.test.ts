import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_COVER_DESIGN, type BookInfo, type CoverDesign } from '../../shared/book'
import { getBook } from '../repositories/book-repo'
import { BOOK_FILE_NAME, openBookFile } from '../storage/book-file'
import { StorageError } from '../storage/errors'
import { removeTempDir } from '../test-helpers'
import {
  bookFilePath,
  bookFolderName,
  createBook,
  getBookOverview,
  getSafetyCopyInfo,
  listBooks,
  moveBookToShelf,
  updateBookInfo,
  validateBookInfo
} from './library-service'

const info: BookInfo = {
  title: 'O Último Dragão',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}

describe('validateBookInfo', () => {
  it('aceita dados válidos e tira espaços das pontas', () => {
    const result = validateBookInfo({ ...info, title: '  O Último Dragão  ', author: ' Camila ' })
    expect(result).toEqual({ status: 'valid', info })
  })

  it('exige um título de verdade', () => {
    for (const title of ['', '   ', undefined, 42]) {
      const result = validateBookInfo({ ...info, title })
      expect(result).toEqual({ status: 'invalid', errors: { title: 'O livro precisa de um título.' } })
    }
  })

  it('exige pelo menos um idioma conhecido', () => {
    for (const languages of [[], ['fr-FR'], 'pt-BR', undefined]) {
      const result = validateBookInfo({ ...info, languages })
      expect(result).toEqual({ status: 'invalid', errors: { languages: 'Escolha pelo menos um idioma.' } })
    }
  })

  it('organiza os idiomas: sem repetição e sempre na mesma ordem', () => {
    const result = validateBookInfo({ ...info, languages: ['en-US', 'pt-BR', 'en-US'] })
    expect(result.status === 'valid' && result.info.languages).toEqual(['pt-BR', 'en-US'])
  })

  it('aceita o italiano, sozinho ou com os outros idiomas (PT, EN, IT)', () => {
    const alone = validateBookInfo({ ...info, languages: ['it-IT'] })
    expect(alone.status === 'valid' && alone.info.languages).toEqual(['it-IT'])
    const all = validateBookInfo({ ...info, languages: ['it-IT', 'pt-BR', 'en-US'] })
    expect(all.status === 'valid' && all.info.languages).toEqual(['pt-BR', 'en-US', 'it-IT'])
  })

  it('recusa cor de capa desconhecida', () => {
    const result = validateBookInfo({ ...info, coverColor: 'roxo' })
    expect(result).toEqual({ status: 'invalid', errors: { coverColor: 'Escolha uma cor para a capa.' } })
  })

  it('aceita os enfeites da capa conhecidos', () => {
    const cover: CoverDesign = { art: 'rain', frame: 'medallion', top: 'none', bottom: 'leaves' }
    expect(validateBookInfo({ ...info, cover })).toEqual({ status: 'valid', info: { ...info, cover } })
  })

  it('recusa enfeite de capa desconhecido (o dragão e a moldura celeste ficaram de fora)', () => {
    for (const cover of [
      { ...DEFAULT_COVER_DESIGN, art: 'dragon' },
      { ...DEFAULT_COVER_DESIGN, frame: 'celestial' },
      { ...DEFAULT_COVER_DESIGN, top: 'arc' },
      { art: 'constellation' },
      'constellation',
      null
    ]) {
      const result = validateBookInfo({ ...info, cover })
      expect(result).toEqual({
        status: 'invalid',
        errors: { cover: 'Escolha os enfeites da capa entre as opções.' }
      })
    }
  })

  it('mostra todos os problemas de uma vez', () => {
    const result = validateBookInfo({})
    expect(result.status === 'invalid' && Object.keys(result.errors).sort()).toEqual([
      'coverColor',
      'languages',
      'title'
    ])
  })
})

describe('bookFolderName', () => {
  it('mantém o título quando ele já é um nome de pasta válido', () => {
    expect(bookFolderName('O Último Dragão')).toBe('O Último Dragão')
  })

  it('troca os caracteres que o Windows não aceita', () => {
    expect(bookFolderName('Capítulo 1: O começo?')).toBe('Capítulo 1 O começo')
    expect(bookFolderName('A/B\\C*D"E<F>G|H')).toBe('A B C D E F G H')
  })

  it('não termina em ponto nem espaço (o Windows não aceita)', () => {
    expect(bookFolderName('E então...')).toBe('E então')
  })

  it('não começa com ponto (a estante e o backup pulam essas pastas)', () => {
    expect(bookFolderName('.Segredo')).toBe('Segredo')
    expect(bookFolderName('...Fim')).toBe('Fim')
    expect(bookFolderName('. . Segredo')).toBe('Segredo')
    expect(bookFolderName('.lixeira')).toBe('lixeira')
  })

  it('título só com pontos vira "Livro sem título"', () => {
    expect(bookFolderName('.')).toBe('Livro sem título')
    expect(bookFolderName('...')).toBe('Livro sem título')
  })

  it('evita os nomes reservados do Windows', () => {
    expect(bookFolderName('CON')).toBe('CON (livro)')
    expect(bookFolderName('nul.txt')).toBe('nul.txt (livro)')
  })

  it('título só com símbolos vira "Livro sem título"', () => {
    expect(bookFolderName('???')).toBe('Livro sem título')
  })

  it('encurta títulos muito longos sem cortar um emoji ao meio', () => {
    const name = bookFolderName('🐉'.repeat(100))
    expect(Array.from(name)).toHaveLength(80)
    expect(name).toBe('🐉'.repeat(80))
  })
})

describe('createBook', () => {
  let libraryDir: string

  beforeEach(() => {
    // A biblioteca ainda não existe: createBook deve criá-la.
    libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
  })

  afterEach(async () => {
    await removeTempDir(join(libraryDir, '..'))
  })

  it('cria a pasta do livro com o arquivo dentro, e o livro pode ser lido', () => {
    const result = createBook(libraryDir, info, new Date('2026-10-03T12:00:00.000Z'))

    expect(result).toEqual({
      status: 'created',
      folderName: 'O Último Dragão',
      book: {
        ...info,
        cover: DEFAULT_COVER_DESIGN,
        synopsis: {},
        shelf: 'writing',
        createdAt: '2026-10-03T12:00:00.000Z',
        updatedAt: '2026-10-03T12:00:00.000Z'
      }
    })
    expect(readdirSync(join(libraryDir, 'O Último Dragão'))).toEqual([BOOK_FILE_NAME])

    const db = openBookFile(join(libraryDir, 'O Último Dragão', BOOK_FILE_NAME))
    expect(getBook(db)?.title).toBe('O Último Dragão')
    db.close()
  })

  it('dois livros com o mesmo título ganham pastas diferentes', () => {
    createBook(libraryDir, info)
    const second = createBook(libraryDir, info)
    const third = createBook(libraryDir, { ...info, title: 'o último dragão' }) // Windows: mesma pasta

    expect(second.status === 'created' && second.folderName).toBe('O Último Dragão (2)')
    expect(third.status === 'created' && third.folderName).toBe('o último dragão (3)')
    expect(readdirSync(libraryDir).sort()).toEqual([
      'O Último Dragão',
      'O Último Dragão (2)',
      'o último dragão (3)'
    ])
  })

  it('dados inválidos não criam nada no disco', () => {
    const result = createBook(libraryDir, { ...info, title: '' })
    expect(result.status).toBe('invalid')
    expect(existsSync(libraryDir)).toBe(false)
  })
})

describe('bookFilePath', () => {
  const library = 'D:\\Inkbound\\Livros'

  it('aceita o nome de uma pasta da biblioteca', () => {
    expect(bookFilePath(library, 'O Último Dragão')).toBe(
      'D:\\Inkbound\\Livros\\O Último Dragão\\livro.inkbound'
    )
  })

  it('recusa nomes que tentam sair da biblioteca ou não são pastas simples', () => {
    for (const name of [
      '..',
      '.',
      '...',
      'Livro.',
      'Livro ',
      '..\\..\\Windows',
      '../segredo',
      'a\\b',
      'a/b',
      'C:',
      'C:\\',
      '',
      '  '
    ]) {
      expect(bookFilePath(library, name), JSON.stringify(name)).toBeNull()
    }
  })

  it('recusa o que nem é texto', () => {
    for (const name of [undefined, null, 42, ['O Último Dragão'], { name: 'x' }]) {
      expect(bookFilePath(library, name)).toBeNull()
    }
  })

  it('dá a mesma resposta se chamada várias vezes seguidas', () => {
    // Proteção contra o problema da expressão regular com "g" (ver HAS_INVALID_CHAR).
    expect([1, 2, 3].map(() => bookFilePath(library, 'a:b'))).toEqual([null, null, null])
  })
})

describe('getBookOverview', () => {
  let libraryDir: string

  beforeEach(() => {
    libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
  })

  afterEach(async () => {
    await removeTempDir(join(libraryDir, '..'))
  })

  it('devolve o livro e os números (ainda zero) por idioma', () => {
    createBook(libraryDir, info)
    const overview = getBookOverview(libraryDir, 'O Último Dragão')

    expect(overview.folderName).toBe('O Último Dragão')
    expect(overview.book.title).toBe('O Último Dragão')
    expect(overview.author).toBe('') // sem nome nas Configurações, a Visão geral não mostra "de …"
    expect(getBookOverview(libraryDir, 'O Último Dragão', { author: 'Camila' }).author).toBe('Camila')
    expect(overview.stats).toEqual({
      words: 0,
      chapters: 0,
      wordsByLanguage: [
        { language: 'pt-BR', words: 0 },
        { language: 'en-US', words: 0 }
      ]
    })
  })

  it('livro que não existe: erro "não encontrado"', () => {
    expect(() => getBookOverview(libraryDir, 'Não existe')).toThrow(StorageError)
  })

  it('ao abrir com safetyCopy, guarda uma cópia; sem mudanças, não repete', () => {
    createBook(libraryDir, info)
    getBookOverview(libraryDir, 'O Último Dragão', { safetyCopy: true })
    getBookOverview(libraryDir, 'O Último Dragão', { safetyCopy: true })

    expect(getSafetyCopyInfo(libraryDir, 'O Último Dragão').count).toBe(1)
  })

  it('sem safetyCopy (ex.: montar a estante), não faz cópia', () => {
    createBook(libraryDir, info)
    getBookOverview(libraryDir, 'O Último Dragão')
    expect(getSafetyCopyInfo(libraryDir, 'O Último Dragão')).toEqual({ count: 0, latestAt: null })
  })

  it('nome que tenta sair da biblioteca: erro "não encontrado", sem tocar no disco', () => {
    try {
      getBookOverview(libraryDir, '..\\..\\Windows')
      expect.unreachable('deveria ter falhado')
    } catch (error) {
      expect((error as StorageError).code).toBe('not-found')
    }
  })
})

describe('updateBookInfo', () => {
  let libraryDir: string

  beforeEach(() => {
    libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
    createBook(libraryDir, info, new Date('2026-10-01T10:00:00.000Z'))
  })

  afterEach(async () => {
    await removeTempDir(join(libraryDir, '..'))
  })

  it('salva as informações novas e a data de edição; a de criação fica', () => {
    const result = updateBookInfo(
      libraryDir,
      'O Último Dragão',
      { ...info, title: 'O Último Dragão — edição revista', languages: ['pt-BR'], coverColor: 'ochre' },
      new Date('2026-10-03T15:00:00.000Z')
    )

    expect(result).toEqual({
      status: 'saved',
      book: {
        ...info,
        title: 'O Último Dragão — edição revista',
        languages: ['pt-BR'],
        coverColor: 'ochre',
        cover: DEFAULT_COVER_DESIGN,
        synopsis: {},
        shelf: 'writing',
        createdAt: '2026-10-01T10:00:00.000Z',
        updatedAt: '2026-10-03T15:00:00.000Z'
      }
    })
  })

  it('salva os enfeites da capa; sem eles, os que o livro já tinha ficam', () => {
    const cover: CoverDesign = { art: 'lilies', frame: 'lace', top: 'sunrise', bottom: 'three-stars' }
    const saved = updateBookInfo(libraryDir, 'O Último Dragão', { ...info, cover })
    expect(saved.status === 'saved' && saved.book.cover).toEqual(cover)

    const again = updateBookInfo(libraryDir, 'O Último Dragão', { ...info, title: 'Outro título' })
    expect(again.status === 'saved' && again.book.cover).toEqual(cover)
  })

  it('salva a sinopse em cada idioma; sem ela no pedido, a que o livro tem fica (ajuste 26)', () => {
    const saved = updateBookInfo(libraryDir, 'O Último Dragão', {
      ...info,
      synopsis: { 'pt-BR': '  Kael volta.\r\n\r\nO dragão, não.  ', 'en-US': 'Kael returns.', 'fr-FR': 'x', 'it-IT': 3 }
    })
    const both = { 'pt-BR': 'Kael volta.\n\nO dragão, não.', 'en-US': 'Kael returns.' }
    expect(saved.status === 'saved' && saved.book.synopsis).toEqual(both)

    // Outro pedido sem a sinopse (ou só com um idioma) não apaga o que já estava.
    const other = updateBookInfo(libraryDir, 'O Último Dragão', { ...info, title: 'Outro título' })
    expect(other.status === 'saved' && other.book.synopsis).toEqual(both)
    const one = updateBookInfo(libraryDir, 'O Último Dragão', { ...info, synopsis: { 'en-US': 'He returns.' } })
    expect(one.status === 'saved' && one.book.synopsis).toEqual({ ...both, 'en-US': 'He returns.' })

    // Texto vazio tira a daquele idioma.
    const cleared = updateBookInfo(libraryDir, 'O Último Dragão', { ...info, synopsis: { 'en-US': '   ' } })
    expect(cleared.status === 'saved' && cleared.book.synopsis).toEqual({ 'pt-BR': both['pt-BR'] })
  })

  it('tirar um idioma do livro não apaga a sinopse dele: ela volta com o idioma', () => {
    updateBookInfo(libraryDir, 'O Último Dragão', { ...info, synopsis: { 'en-US': 'Kael returns.' } })
    updateBookInfo(libraryDir, 'O Último Dragão', { ...info, languages: ['pt-BR'] })
    const back = updateBookInfo(libraryDir, 'O Último Dragão', { ...info, languages: ['pt-BR', 'en-US'] })
    expect(back.status === 'saved' && back.book.synopsis).toEqual({ 'en-US': 'Kael returns.' })
  })

  it('o autor antigo, guardado no arquivo, não é apagado ao editar (o nome agora fica nas Configurações)', () => {
    const file = join(libraryDir, 'O Último Dragão', BOOK_FILE_NAME)
    const before = openBookFile(file)
    before.prepare("UPDATE book SET author = 'Camila' WHERE id = 1").run()
    before.close()

    updateBookInfo(libraryDir, 'O Último Dragão', { ...info, title: 'Outro título' })

    const after = openBookFile(file)
    const row = after.prepare('SELECT title, author FROM book WHERE id = 1').get() as { title: string; author: string }
    after.close()
    expect(row).toEqual({ title: 'Outro título', author: 'Camila' })
  })

  it('a pasta continua com o nome original quando o título muda', () => {
    updateBookInfo(libraryDir, 'O Último Dragão', { ...info, title: 'Outro título' })
    expect(readdirSync(libraryDir)).toEqual(['O Último Dragão'])
    expect(getBookOverview(libraryDir, 'O Último Dragão').book.title).toBe('Outro título')
  })

  it('dados inválidos não mudam nada', () => {
    const result = updateBookInfo(libraryDir, 'O Último Dragão', { ...info, title: '' })
    expect(result).toEqual({ status: 'invalid', errors: { title: 'O livro precisa de um título.' } })
    expect(getBookOverview(libraryDir, 'O Último Dragão').book.title).toBe('O Último Dragão')
  })

  it('livro que não existe: erro "não encontrado"', () => {
    expect(() => updateBookInfo(libraryDir, 'Não existe', info)).toThrow(StorageError)
  })
})

describe('listBooks', () => {
  let libraryDir: string

  beforeEach(() => {
    libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
  })

  afterEach(async () => {
    await removeTempDir(join(libraryDir, '..'))
  })

  const titles = (entries: ReturnType<typeof listBooks>) =>
    entries.map((entry) => (entry.status === 'ok' ? entry.book.title : `ilegível: ${entry.folderName}`))

  it('biblioteca que ainda não existe é uma estante vazia', () => {
    expect(listBooks(libraryDir)).toEqual([])
  })

  it('lista os livros, os editados mais recentemente primeiro', () => {
    createBook(libraryDir, { ...info, title: 'Antigo' }, new Date('2026-01-10T10:00:00Z'))
    createBook(libraryDir, { ...info, title: 'Recente' }, new Date('2026-10-03T10:00:00Z'))
    createBook(libraryDir, { ...info, title: 'Do meio' }, new Date('2026-05-20T10:00:00Z'))

    expect(titles(listBooks(libraryDir))).toEqual(['Recente', 'Do meio', 'Antigo'])
  })

  it('ignora o que não é livro: arquivos soltos, pastas ocultas e pastas sem livro', () => {
    createBook(libraryDir, info)
    writeFileSync(join(libraryDir, 'anotações.txt'), 'texto')
    mkdirSync(join(libraryDir, '.oculta'))
    mkdirSync(join(libraryDir, 'Pasta qualquer'))

    expect(titles(listBooks(libraryDir))).toEqual(['O Último Dragão'])
  })

  it('encontra um livro cujo título começa com ponto', () => {
    const result = createBook(libraryDir, { ...info, title: '.Segredo' })

    expect(result.status === 'created' && result.folderName).toBe('Segredo')
    // O título do livro continua como foi digitado; só a pasta muda.
    expect(titles(listBooks(libraryDir))).toEqual(['.Segredo'])
  })

  it('um livro danificado aparece com o motivo, e não esconde os outros', () => {
    createBook(libraryDir, { ...info, title: 'Bom' })
    mkdirSync(join(libraryDir, 'Estragado'))
    writeFileSync(join(libraryDir, 'Estragado', BOOK_FILE_NAME), 'isto não é um banco de dados '.repeat(10))

    const entries = listBooks(libraryDir)
    expect(titles(entries)).toEqual(['Bom', 'ilegível: Estragado'])
    expect(entries[1]).toMatchObject({ status: 'unreadable', reason: expect.stringMatching(/danificado/) })
  })

  it('ler a estante não deixa arquivos extras ao lado dos livros', () => {
    createBook(libraryDir, info)
    listBooks(libraryDir)
    expect(readdirSync(join(libraryDir, 'O Último Dragão'))).toEqual([BOOK_FILE_NAME])
  })
})

describe('moveBookToShelf', () => {
  let libraryDir: string

  beforeEach(() => {
    libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
    createBook(libraryDir, info, new Date('2026-10-01T10:00:00.000Z'))
  })

  afterEach(async () => {
    await removeTempDir(join(libraryDir, '..'))
  })

  it('muda a estante, e a estante lida depois é a nova', () => {
    expect(moveBookToShelf(libraryDir, 'O Último Dragão', 'completed').shelf).toBe('completed')
    const [entry] = listBooks(libraryDir)
    expect(entry?.status === 'ok' && entry.book.shelf).toBe('completed')

    moveBookToShelf(libraryDir, 'O Último Dragão', 'archived')
    expect(getBookOverview(libraryDir, 'O Último Dragão').book.shelf).toBe('archived')
  })

  it('põe em destaque e tira; de lá, ir para outra estante não deixa o destaque para trás', () => {
    const shelfNow = () => getBookOverview(libraryDir, 'O Último Dragão').book.shelf
    expect(moveBookToShelf(libraryDir, 'O Último Dragão', 'featured').shelf).toBe('featured')
    expect(shelfNow()).toBe('featured')
    moveBookToShelf(libraryDir, 'O Último Dragão', 'archived')
    expect(shelfNow()).toBe('archived')
    moveBookToShelf(libraryDir, 'O Último Dragão', 'writing')
    expect(shelfNow()).toBe('writing')
  })

  it('mudar de estante não conta como edição: a data de edição fica', () => {
    const book = moveBookToShelf(libraryDir, 'O Último Dragão', 'archived')
    expect(book.updatedAt).toBe('2026-10-01T10:00:00.000Z')
  })

  it('recusa uma estante desconhecida, sem mudar nada', () => {
    for (const shelf of ['lixo', '', undefined, 3]) {
      expect(() => moveBookToShelf(libraryDir, 'O Último Dragão', shelf)).toThrow(/Estante desconhecida/)
    }
    expect(getBookOverview(libraryDir, 'O Último Dragão').book.shelf).toBe('writing')
  })

  it('livro que não existe: erro "não encontrado"', () => {
    expect(() => moveBookToShelf(libraryDir, 'Não existe', 'completed')).toThrow(StorageError)
  })
})
