import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo, CreateBookResult, Language } from '../../shared/book'
import { paperLabel } from '../../shared/labels'
import type { StructureNode } from '../../shared/manuscript'
import type { RichTextDoc, RichTextNode } from '../../shared/rich-text'
import { removeTempDir } from '../test-helpers'
import { createBackup, README_FILE_NAME } from './backup-service'
import { saveBookBrainstorm } from './brainstorm-service'
import { addCharacter, saveCharacter } from './character-service'
import { addIllustration } from './illustration-service'
import { addFragment, addSeed, openSeedStory, saveSeedStoryDetails, saveSeedStoryText } from './library-data-service'
import { createBook, withBook } from './library-service'
import { addChapter, addPart, addScene, getSceneText, getStructure, renameItem, saveSceneText } from './manuscript-service'
import { addNote, saveNote } from './note-service'
import { addPlace, savePlace } from './place-service'
import { markdownToText, windowsText } from './readable-export'
import { addEvent, saveEvent } from './timeline-service'

// ---------------------------------------------------------------------------
// Do Markdown do Inkbound para texto simples
// ---------------------------------------------------------------------------

describe('markdownToText', () => {
  it('títulos viram linhas simples, com uma linha em branco a mais antes', () => {
    expect(markdownToText('# O Último Dragão\n\n*Camila*\n\n## Capítulo 1 · O Começo\n\nTexto.\n')).toBe(
      'O Último Dragão\n\nCamila\n\n\nCapítulo 1 · O Começo\n\nTexto.\n'
    )
  })

  it('negrito, itálico e sublinhado somem; o texto fica', () => {
    expect(markdownToText('O **mar** *estava* <u>calmo</u>, **muito *calmo***.')).toBe('O mar estava calmo, muito calmo.\n')
  })

  it('o que estava protegido com a barra volta a ser o caractere escrito', () => {
    expect(markdownToText('\\* \\* \\*\n\n\\# não é título\n\n1\\. Primeiro\n\n\\[Ilustração: Mapa\\]\n\nC:\\\\pasta')).toBe(
      '* * *\n\n# não é título\n\n1. Primeiro\n\n[Ilustração: Mapa]\n\nC:\\pasta\n'
    )
  })

  it('a quebra de linha (Shift+Enter) continua quebrando a linha, sem a barra', () => {
    expect(markdownToText('Ela leu: **Volte.**\\\nAssinado, K.')).toBe('Ela leu: Volte.\nAssinado, K.\n')
  })

  it('listas continuam com o tracinho', () => {
    expect(markdownToText('- **Idade:** 17\n- **Olhos:** verdes')).toBe('- Idade: 17\n- Olhos: verdes\n')
  })
})

describe('windowsText', () => {
  it('põe o BOM do UTF-8 no começo e CRLF em cada quebra de linha', () => {
    expect(windowsText('a\nb\r\nc\n')).toBe('\uFEFFa\r\nb\r\nc\r\n')
  })
})

// ---------------------------------------------------------------------------
// O backup: abrir a pasta "Para ler" e comparar com o manuscrito
// ---------------------------------------------------------------------------

const info: BookInfo = {
  title: 'O Último Dragão',
  author: 'Camila',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}

const now = new Date(2026, 11, 8, 14, 30, 0)

let root: string
let libraryDir: string
let backupDir: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  libraryDir = join(root, 'Livros')
  backupDir = join(root, 'HD externo', 'Backups Inkbound')
  mkdirSync(backupDir, { recursive: true })
})

afterEach(async () => {
  await removeTempDir(root)
})

function created(result: CreateBookResult): string {
  if (result.status !== 'created') throw new Error('o livro de teste não foi criado')
  return result.folderName
}

// Pedacinhos do texto do editor.
const text = (value: string, ...marks: string[]): RichTextNode => ({
  type: 'text',
  text: value,
  ...(marks.length > 0 ? { marks: marks.map((type) => ({ type })) } : {})
})
const paragraph = (...content: RichTextNode[]): RichTextNode => ({ type: 'paragraph', content })
const doc = (...content: RichTextNode[]): RichTextDoc => ({ type: 'doc', content })
const hardBreak: RichTextNode = { type: 'hardBreak' }

/**
 * Um livro com parte, capítulos, cenas e texto com marcas nos dois idiomas:
 *   Parte I · A Partida
 *     Capítulo 1 · O Começo (duas cenas)
 *   Capítulo 2
 */
function bookWithText(): string {
  const folderName = created(createBook(libraryDir, info))
  withBook(libraryDir, folderName, (db) => {
    const part = addPart(db)
    renameItem(db, part, 'pt-BR', 'A Partida')
    renameItem(db, part, 'en-US', 'The Departure')
    const one = addChapter(db, part)
    renameItem(db, one.chapterId, 'pt-BR', 'O Começo')
    saveSceneText(
      db,
      one.sceneId,
      'pt-BR',
      doc(
        paragraph(text('O quarto estava em '), text('silêncio', 'italic'), text('.')),
        paragraph(text('Ela leu: '), text('Volte.', 'bold'), hardBreak, text('Assinado, K.')),
        paragraph(text('* * *')),
        paragraph(text('# Isto não é um título, é o que ela escreveu.')),
        paragraph(text('1. Primeiro, o mapa.'))
      )
    )
    saveSceneText(db, one.sceneId, 'en-US', doc(paragraph(text('The room was '), text('silent', 'italic'), text('.'))))
    const secondScene = addScene(db, one.chapterId)
    saveSceneText(db, secondScene, 'pt-BR', doc(paragraph(text('Na manhã seguinte, choveu.'))))
    const two = addChapter(db, null)
    saveSceneText(db, two.sceneId, 'pt-BR', doc(paragraph(text('Arken surgiu no horizonte.'))))
  })
  return folderName
}

/** Lê um .txt da cópia legível, conferindo que abre certo no Bloco de Notas (BOM e CRLF). */
function readWindowsText(path: string): string {
  const bytes = readFileSync(path)
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]) // o BOM do UTF-8
  const content = bytes.toString('utf8').slice(1)
  expect(content).not.toMatch(/[^\r]\n/) // toda quebra de linha é CRLF
  return content.replace(/\r\n/g, '\n')
}

/**
 * O manuscrito como está na biblioteca, num idioma: o título, o autor, o título de
 * cada parte e capítulo e o texto de cada parágrafo (sem as marcas), na ordem.
 */
function manuscriptPieces(folderName: string, language: Language): string[] {
  return withBook(libraryDir, folderName, (db, book) => {
    const pieces = [book.title, book.author]
    const visit = (nodes: StructureNode[]) => {
      for (const node of nodes) {
        if (node.kind === 'scene') {
          for (const block of getSceneText(db, node.id, language).doc?.content ?? []) {
            const plain = (block.content ?? []).map((inline) => (inline.type === 'hardBreak' ? '\n' : (inline.text ?? ''))).join('')
            if (plain.trim() !== '') pieces.push(plain)
          }
        } else {
          const label = paperLabel(node, language)
          pieces.push(node.title ? `${label} · ${node.title}` : label)
        }
        visit(node.children)
      }
    }
    visit(getStructure(db, language))
    return pieces
  })
}

/**
 * Cada pedaço aparece no texto em linhas só dele (não no meio de outra linha), na
 * mesma ordem da lista.
 */
function expectInOrder(content: string, pieces: string[]) {
  const padded = `\n${content}` // assim a primeira linha também tem um "\n" antes
  let from = 0
  for (const piece of pieces) {
    const at = padded.indexOf(`\n${piece}\n`, from)
    expect(at, `"${piece}" não está numa linha só dele, ou está fora de ordem`).not.toBe(-1)
    from = at + 1 + piece.length // no "\n" do fim do pedaço: o próximo pode vir na linha seguinte
  }
}

describe('backup: a cópia legível ("Para ler")', () => {
  it('um .txt por idioma, que abre no Bloco de Notas, com o texto do manuscrito na ordem', () => {
    const folderName = bookWithText()

    const report = createBackup(libraryDir, backupDir, now)

    expect(report.readableFailed).toEqual([])
    const bookDir = join(backupDir, report.folderName, 'Para ler', folderName)
    // Só o texto: sem personagens, notas... e sem ilustrações, não há os outros arquivos.
    expect(readdirSync(bookDir).sort()).toEqual(['O Último Dragão (EN).txt', 'O Último Dragão (PT).txt'])

    for (const [language, code] of [
      ['pt-BR', 'PT'],
      ['en-US', 'EN']
    ] as const) {
      const content = readWindowsText(join(bookDir, `${folderName} (${code}).txt`))
      expectInOrder(content, manuscriptPieces(folderName, language))
    }
  })

  it('o .txt é o texto puro: sem marcas de Markdown, com os caracteres escritos e as linhas quebradas', () => {
    const folderName = bookWithText()

    const report = createBackup(libraryDir, backupDir, now)

    const content = readWindowsText(join(backupDir, report.folderName, 'Para ler', folderName, `${folderName} (PT).txt`))
    expect(content).toBe(
      [
        'O Último Dragão',
        '',
        'Camila',
        '',
        '',
        'Parte I · A Partida',
        '',
        '',
        'Capítulo 1 · O Começo',
        '',
        '',
        'Cena 1',
        '',
        'O quarto estava em silêncio.',
        '',
        'Ela leu: Volte.',
        'Assinado, K.',
        '',
        '* * *',
        '',
        '# Isto não é um título, é o que ela escreveu.',
        '',
        '1. Primeiro, o mapa.',
        '',
        '',
        'Cena 2',
        '',
        'Na manhã seguinte, choveu.',
        '',
        '',
        'Capítulo 2',
        '',
        'Arken surgiu no horizonte.',
        ''
      ].join('\n')
    )
  })

  it('personagens, linha do tempo, lugares, notas e Brainstorm num .txt do livro', () => {
    const folderName = created(createBook(libraryDir, info))
    withBook(libraryDir, folderName, (db) => {
      const luna = addCharacter(db)
      saveCharacter(db, luna.id, { name: 'Luna', role: 'Cartógrafa', main: true, notes: 'Guarda os *mapas*.' })
      const arken = addPlace(db)
      savePlace(db, arken.id, { name: 'Arken', kind: 'Cidade portuária' })
      const event = addEvent(db, 21)
      saveEvent(db, event.id, { title: 'Luna chega a Arken', year: 21, characterIds: [luna.id], placeIds: [arken.id] })
      const note = addNote(db, new Date('2026-12-01T12:00:00.000Z'))
      saveNote(db, note.id, { body: 'E se a cidade cair antes?' })
    })
    saveBookBrainstorm(libraryDir, folderName, doc(paragraph(text('No começo, ela era '), text('maga', 'bold'), text('.'))))

    const report = createBackup(libraryDir, backupDir, now)

    const content = readWindowsText(
      join(backupDir, report.folderName, 'Para ler', folderName, 'Notas, personagens e linha do tempo.txt')
    )
    expectInOrder(content, [
      'O Último Dragão — Personagens',
      'Luna',
      'Cartógrafa · principal',
      'Guarda os *mapas*.', // o "*" escrito por ela continua lá
      'O Último Dragão — Linha do tempo',
      'Ano 21 · Luna chega a Arken',
      'Personagens: Luna · Lugares: Arken',
      'O Último Dragão — Lugares',
      'Arken',
      'Cidade portuária',
      'O Último Dragão — Notas',
      '1 de dezembro de 2026',
      'E se a cidade cair antes?',
      'O Último Dragão — Brainstorm',
      'No começo, ela era maga.'
    ])
  })

  it('as ilustrações vão como imagens, com o nome que aparece no texto', () => {
    const folderName = created(createBook(libraryDir, info))
    const image = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3])
    withBook(libraryDir, folderName, (db) => {
      const prepared = { image: { data: image, type: 'image/jpeg', width: 2400, height: 1600 }, thumb: new Uint8Array([9]) }
      addIllustration(db, prepared, 'Mapa de Arken')
      addIllustration(db, prepared, 'Mapa de Arken') // mesmo nome: ganha "(2)"
    })

    const report = createBackup(libraryDir, backupDir, now)

    const bookDir = join(backupDir, report.folderName, 'Para ler', folderName)
    expect(readdirSync(join(bookDir, 'Ilustrações')).sort()).toEqual(['Mapa de Arken (2).jpg', 'Mapa de Arken.jpg'])
    expect([...readFileSync(join(bookDir, 'Ilustrações', 'Mapa de Arken.jpg'))]).toEqual([...image])
    expect(readWindowsText(join(bookDir, `${folderName} (PT).txt`))).toContain('\n[Ilustração: Mapa de Arken]\n')
  })

  it('o Stories Board (com fragmentos e contos) e o Commonplace num .txt', () => {
    created(createBook(libraryDir, info))
    const quote = addFragment(libraryDir, {
      kind: 'quote',
      text: 'A esperança é a coisa com penas.',
      source: 'Emily Dickinson',
      meaning: '',
      moods: ['esperança']
    })
    addFragment(libraryDir, { kind: 'word', text: 'petricor', source: '', meaning: 'cheiro de chuva', moods: [] })
    const seed = addSeed(libraryDir, {
      title: '',
      premise: 'Um faroleiro recebe cartas endereçadas ao mar.',
      size: 'short',
      pull: 3,
      moods: ['mar'],
      fragmentIds: [quote.id]
    })
    openSeedStory(libraryDir, seed.id)
    saveSeedStoryText(libraryDir, seed.id, doc(paragraph(text('A primeira carta chegou numa '), text('terça', 'italic'), text('.'))))
    saveSeedStoryDetails(libraryDir, seed.id, { title: 'O Faroleiro', language: 'pt-BR' })

    const report = createBackup(libraryDir, backupDir, now)

    const content = readWindowsText(join(backupDir, report.folderName, 'Para ler', 'Stories Board e Commonplace.txt'))
    expectInOrder(content, [
      'Stories Board e Commonplace',
      'Stories Board',
      'Um faroleiro recebe cartas endereçadas ao mar.',
      'Conto · pull forte · humores: mar',
      'Um faroleiro recebe cartas endereçadas ao mar.',
      'Fragmentos anexados:',
      '- A esperança é a coisa com penas. — Emily Dickinson',
      'Conto: O Faroleiro',
      'A primeira carta chegou numa terça.',
      'Commonplace',
      // Os mais novos primeiro.
      'Palavra',
      'petricor — cheiro de chuva',
      'Citação · humores: esperança',
      'A esperança é a coisa com penas. — Emily Dickinson'
    ])
  })

  it('quadro e Commonplace vazios também ganham o .txt, dizendo que estão vazios', () => {
    created(createBook(libraryDir, info))
    addFragment(libraryDir, { kind: 'phrase', text: 'Só uma frase.', source: '', meaning: '', moods: [] })

    const report = createBackup(libraryDir, backupDir, now)

    const content = readWindowsText(join(backupDir, report.folderName, 'Para ler', 'Stories Board e Commonplace.txt'))
    expect(content).toContain('\nO quadro está vazio.\n')
    expect(content).toContain('\nFrase\nSó uma frase.\n')
  })

  it('LEIA PRIMEIRO.txt explica cada pasta, como restaurar e o formato dos dados', () => {
    created(createBook(libraryDir, info))

    const report = createBackup(libraryDir, backupDir, now)

    const readme = readWindowsText(join(backupDir, report.folderName, README_FILE_NAME))
    expect(readme).toContain('"Para ler"')
    expect(readme).toContain('"Dados do Inkbound"')
    expect(readme).toContain(libraryDir)
    expect(readme).toContain('SQLite')
    expect(readme).toContain('item_text')
    expect(readme).toContain('"Markdown\\Contos"')
    expect(readme).toContain('.biblioteca\\biblioteca.inkbound')
    expect(readme).toContain('Feito em 8 de dezembro de 2026')
    // O LEIA-ME antigo não existe mais.
    expect(existsSync(join(backupDir, report.folderName, 'LEIA-ME.txt'))).toBe(false)
  })

  it('backup.json lista os arquivos da cópia legível de cada livro', () => {
    const folderName = bookWithText()

    const report = createBackup(libraryDir, backupDir, now)

    const manifest = JSON.parse(readFileSync(join(backupDir, report.folderName, 'backup.json'), 'utf8'))
    expect(manifest.books[0].folderName).toBe(folderName)
    expect(manifest.books[0].readable).toEqual(['O Último Dragão (PT).txt', 'O Último Dragão (EN).txt'])
  })
})
