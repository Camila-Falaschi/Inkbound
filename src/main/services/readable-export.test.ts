import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { extractImages, extractText, extractTextItems, getMeta } from 'unpdf'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo, CreateBookResult, Language } from '../../shared/book'
import { paperLabel, questLongDate } from '../../shared/labels'
import type { StructureNode } from '../../shared/manuscript'
import type { RichTextDoc, RichTextNode } from '../../shared/rich-text'
import { removeTempDir, TEST_PDF_FONTS } from '../test-helpers'
import { createBackup, README_FILE_NAME } from './backup-service'
import { saveBookBrainstorm } from './brainstorm-service'
import { addCharacter, saveCharacter } from './character-service'
import { removeCoverImage, setCoverImage } from './cover-image-service'
import { addIllustration, saveIllustration } from './illustration-service'
import { addFragment, addSeed, openSeedStory, saveSeedStoryDetails, saveSeedStoryText } from './library-data-service'
import { createBook, updateBookInfo, withBook } from './library-service'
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
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}

const now = new Date(2026, 11, 8, 14, 30, 0)
/** O nome do autor das Configurações, que o backup recebe (ajuste 5). */
const AUTHOR = 'Camila'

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
 * No .txt, o título de um capítulo fica "Capítulo 1 · O Começo"; no PDF, o rótulo e o
 * título ficam em linhas separadas (headingJoin muda o que vai entre os dois).
 */
function manuscriptPieces(folderName: string, language: Language, headingJoin = ' · '): string[] {
  return withBook(libraryDir, folderName, (db, book) => {
    const pieces = [book.title, AUTHOR]
    const visit = (nodes: StructureNode[]) => {
      for (const node of nodes) {
        if (node.kind === 'scene') {
          for (const block of getSceneText(db, node.id, language).doc?.content ?? []) {
            const plain = (block.content ?? []).map((inline) => (inline.type === 'hardBreak' ? '\n' : (inline.text ?? ''))).join('')
            if (plain.trim() !== '') pieces.push(plain)
          }
        } else {
          const label = paperLabel(node, language)
          pieces.push(node.title ? `${label}${headingJoin}${node.title}` : label)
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

/**
 * Uma imagem PNG de verdade, bem pequena (cinza, sem transparência), montada aqui:
 * a assinatura do PNG e os blocos IHDR (tamanho e tipo), IDAT (os pixels) e IEND.
 */
function tinyPng(width: number, height: number): Uint8Array {
  const chunk = (type: string, data: Buffer) => {
    const typeAndData = Buffer.concat([Buffer.from(type, 'latin1'), data])
    const out = Buffer.alloc(4 + typeAndData.length + 4)
    out.writeUInt32BE(data.length, 0)
    typeAndData.copy(out, 4)
    out.writeUInt32BE(crc32(typeAndData), 4 + typeAndData.length)
    return out
  }
  const header = Buffer.alloc(13) // compressão, filtro e entrelaçamento: 0 (o padrão)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8 // 8 bits por cor
  header[9] = 2 // RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0x80)]) // cada linha: o filtro (0) e os pixels
  const pixels = Buffer.concat(Array.from({ length: height }, () => row))
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(pixels)),
      chunk('IEND', Buffer.alloc(0))
    ])
  )
}

/** Espaços, quebras de linha e tabulações viram um espaço só. */
const squeeze = (value: string) => value.replace(/\s+/g, ' ').trim()

/**
 * Lê o texto de um PDF da cópia legível, página por página (cada página numa linha só:
 * no PDF, onde a linha quebra depende da largura da página, não do texto).
 */
async function readPdfPages(path: string): Promise<string[]> {
  const bytes = readFileSync(path)
  expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-')
  const { text } = await extractText(new Uint8Array(bytes))
  return text.map(squeeze)
}

/** Cada pedaço aparece no texto inteiro (sem ser no meio de uma palavra), na mesma ordem. */
function expectInOrderPlain(content: string, pieces: string[]) {
  const padded = ` ${content} `
  let from = 0
  for (const piece of pieces.map(squeeze)) {
    const at = padded.indexOf(` ${piece} `, from)
    expect(at, `"${piece}" não está no PDF, ou está fora de ordem`).not.toBe(-1)
    from = at + 1 + piece.length
  }
}

describe('backup: a cópia legível ("Para ler")', () => {
  it('um .txt por idioma, que abre no Bloco de Notas, com o texto do manuscrito na ordem', async () => {
    const folderName = bookWithText()

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    expect(report.readableFailed).toEqual([])
    const bookDir = join(backupDir, report.folderName, 'Para ler', folderName)
    // Só o livro: sem personagens, notas... e sem ilustrações, não há os outros arquivos.
    expect(readdirSync(bookDir).sort()).toEqual([
      'O Último Dragão (EN).pdf',
      'O Último Dragão (EN).txt',
      'O Último Dragão (PT).pdf',
      'O Último Dragão (PT).txt'
    ])

    for (const [language, code] of [
      ['pt-BR', 'PT'],
      ['en-US', 'EN']
    ] as const) {
      const content = readWindowsText(join(bookDir, `${folderName} (${code}).txt`))
      expectInOrder(content, manuscriptPieces(folderName, language))
    }
  })

  it('o .txt é o texto puro: sem marcas de Markdown, com os caracteres escritos e as linhas quebradas', async () => {
    const folderName = bookWithText()

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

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

  it('um PDF por idioma, com o texto do manuscrito na ordem', async () => {
    const folderName = bookWithText()

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    expect(report.readableFailed).toEqual([])
    for (const [language, code] of [
      ['pt-BR', 'PT'],
      ['en-US', 'EN']
    ] as const) {
      const pages = await readPdfPages(join(backupDir, report.folderName, 'Para ler', folderName, `${folderName} (${code}).pdf`))
      expectInOrderPlain(pages.join(' '), manuscriptPieces(folderName, language, ' '))
    }
  })

  it('o PDF é montado como livro: folha de rosto, a parte e cada capítulo numa página nova, com o número embaixo', async () => {
    const folderName = bookWithText()

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    const path = join(backupDir, report.folderName, 'Para ler', folderName, `${folderName} (PT).pdf`)
    expect(await readPdfPages(path)).toEqual([
      'O Último Dragão Camila', // a folha de rosto, sem número
      'Parte I A Partida 2',
      'Capítulo 1 O Começo Cena 1 O quarto estava em silêncio. Ela leu: Volte. Assinado, K. * * * ' +
        '# Isto não é um título, é o que ela escreveu. 1. Primeiro, o mapa. Cena 2 Na manhã seguinte, choveu. 3',
      'Capítulo 2 Arken surgiu no horizonte. 4'
    ])
    // O título e o autor também nas propriedades do arquivo.
    const { info } = await getMeta(new Uint8Array(readFileSync(path)))
    expect(info.Title).toBe('O Último Dragão')
    expect(info.Author).toBe('Camila')
    // A fonte vai dentro do arquivo (abre igual em qualquer computador, sem internet).
    const raw = readFileSync(path).toString('latin1')
    expect(raw).toMatch(/\/FontName \/[A-Z]{6}\+Literata-Regular/)
    expect(raw).toMatch(/\/FontFile2 /)
    expect(raw).not.toContain('Helvetica')
  })

  it('no PDF, o parágrafo longo é justificado sem perder os espaços em volta do itálico e do negrito', async () => {
    const folderName = created(createBook(libraryDir, info))
    const long = [
      text('O quarto estava em silêncio quando Luna abriu a janela e deixou entrar o cheiro de '),
      text('petricor', 'italic'),
      text(' que subia das pedras molhadas do porto. Lá embaixo, o '),
      text('Farol Velho', 'bold'),
      text(' piscava fora do ritmo, como se alguém lá em cima tivesse esquecido de contar.')
    ]
    const address = `https://exemplo.com/${'mapas-antigos-de-arken/'.repeat(4)}`
    withBook(libraryDir, folderName, (db) => {
      const { sceneId } = addChapter(db, null)
      saveSceneText(db, sceneId, 'pt-BR', doc(paragraph(...long), paragraph(text(`O endereço era ${address} e mais nada.`))))
    })

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    const path = join(backupDir, report.folderName, 'Para ler', folderName, `${folderName} (PT).pdf`)
    const [, chapter = ''] = await readPdfPages(path)
    expect(chapter).toContain(squeeze(long.map((piece) => piece.text).join('')))
    // O endereço, comprido demais para uma linha, é cortado sem perder nenhuma letra.
    expect(chapter.replace(/ /g, '')).toContain(address)

    // Cada linha do parágrafo, menos a última, termina na margem direita.
    const { items } = await extractTextItems(new Uint8Array(readFileSync(path)))
    const lines = new Map<number, { text: string; right: number }>()
    for (const item of items[1] ?? []) {
      if (!item.str.trim()) continue
      const y = Math.round(item.y)
      const line = lines.get(y) ?? { text: '', right: 0 }
      line.text += item.str
      line.right = Math.max(line.right, item.x + item.width)
      lines.set(y, line)
    }
    const ordered = [...lines.entries()].sort(([a], [b]) => b - a).map(([, line]) => line) // de cima para baixo
    const first = ordered.findIndex((line) => line.text.startsWith('O quarto'))
    const last = ordered.findIndex((line) => line.text.includes('contar.'))
    expect(last - first).toBeGreaterThanOrEqual(2) // o parágrafo ocupa várias linhas
    for (const line of ordered.slice(first, last)) expect(line.right).toBeCloseTo(419.53 - 56, 0)
    // A última linha de um parágrafo fica do tamanho dela, sem esticar.
    const lastLine = ordered.find((line) => line.text.endsWith('e mais nada.'))
    expect(lastLine?.right).toBeLessThan(200)
  })

  it('personagens, linha do tempo, lugares, notas e Brainstorm num .txt do livro', async () => {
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
    const topic = { type: 'topic', content: [text('A magia #1')] } // um tema do Brainstorm (ajuste 39)
    saveBookBrainstorm(
      libraryDir,
      folderName,
      doc(topic, paragraph(text('No começo, ela era '), text('maga', 'bold'), text('.')))
    )

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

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
      'A magia #1',
      'No começo, ela era maga.'
    ])
  })

  it('a sinopse vai num .txt por idioma escrito, e fica fora do PDF (ajuste 26)', async () => {
    const folderName = bookWithText()
    updateBookInfo(libraryDir, folderName, {
      ...info,
      synopsis: { 'pt-BR': 'Kael volta para casa.\n\nO dragão, não.', 'it-IT': 'Kael torna.' }
    })
    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)
    const bookDir = join(backupDir, report.folderName, 'Para ler', folderName)
    const files = readdirSync(bookDir)
    // Em inglês ela não escreveu; o italiano não é um idioma deste livro.
    expect(files.filter((name) => name.startsWith('Sinopse'))).toEqual(['Sinopse (PT).txt'])
    expect(readFileSync(join(bookDir, 'Sinopse (PT).txt'), 'utf8')).toBe(
      '\uFEFFO Último Dragão — Sinopse\r\n\r\nKael volta para casa.\r\n\r\nO dragão, não.\r\n'
    )
    expect(readFileSync(join(bookDir, `${folderName} (PT).txt`), 'utf8')).not.toContain('Kael volta para casa.')
  })

  it('as ilustrações vão como imagens, com o nome que aparece no texto', async () => {
    const folderName = created(createBook(libraryDir, info))
    const image = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3])
    withBook(libraryDir, folderName, (db) => {
      const prepared = { image: { data: image, type: 'image/jpeg', width: 2400, height: 1600 }, thumb: new Uint8Array([9]) }
      addIllustration(db, prepared, 'Mapa de Arken')
      addIllustration(db, prepared, 'Mapa de Arken') // mesmo nome: ganha "(2)"
    })

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    const bookDir = join(backupDir, report.folderName, 'Para ler', folderName)
    expect(readdirSync(join(bookDir, 'Ilustrações')).sort()).toEqual(['Mapa de Arken (2).jpg', 'Mapa de Arken.jpg'])
    expect([...readFileSync(join(bookDir, 'Ilustrações', 'Mapa de Arken.jpg'))]).toEqual([...image])
    expect(readWindowsText(join(bookDir, `${folderName} (PT).txt`))).toContain('\n[Ilustração: Mapa de Arken]\n')
  })

  it('no PDF, a ilustração aparece no lugar dela, com a legenda; a que não abre fica escrita', async () => {
    const folderName = created(createBook(libraryDir, info))
    withBook(libraryDir, folderName, (db) => {
      const { sceneId } = addChapter(db, null)
      saveSceneText(db, sceneId, 'pt-BR', doc(paragraph(text('O mapa estava na mesa.'))))
      const png = { image: { data: tinyPng(4, 2), type: 'image/png', width: 4, height: 2 }, thumb: new Uint8Array([9]) }
      const map = addIllustration(db, png, 'Mapa de Arken')
      saveIllustration(
        db,
        map.id,
        { name: 'Mapa de Arken', display: 'caption', afterId: sceneId, captions: { 'pt-BR': 'O porto, visto do farol.' } },
        info.languages
      )
      // Uma imagem estragada, no começo do livro: não pode derrubar o PDF.
      const broken = { image: { data: new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]), type: 'image/jpeg', width: 10, height: 10 }, thumb: new Uint8Array([9]) }
      addIllustration(db, broken, 'Retrato')
    })

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    expect(report.readableFailed).toEqual([])
    const path = join(backupDir, report.folderName, 'Para ler', folderName, `${folderName} (PT).pdf`)
    expect(await readPdfPages(path)).toEqual([
      'O Último Dragão Camila',
      '[Ilustração: Retrato] 2', // a do começo vem depois da folha de rosto
      'Capítulo 1 O mapa estava na mesa. O porto, visto do farol. 3'
    ])
    const imagesOn = async (page: number) => extractImages(new Uint8Array(readFileSync(path)), page)
    expect(await imagesOn(2)).toEqual([])
    const [image, ...others] = await imagesOn(3)
    expect(others).toEqual([])
    expect([image?.width, image?.height]).toEqual([4, 2])
  })

  it('com imagem de capa e de contracapa, o PDF começa com a capa e termina com a contracapa (ajuste 24)', async () => {
    const folderName = created(createBook(libraryDir, info))
    const front = tinyPng(4, 6)
    const back = tinyPng(2, 3)
    withBook(libraryDir, folderName, (db) => {
      const { sceneId } = addChapter(db, null)
      saveSceneText(db, sceneId, 'pt-BR', doc(paragraph(text('Era uma vez.'))))
      setCoverImage(db, 'front', { image: { data: front, type: 'image/png', width: 4, height: 6 }, thumb: front }, now)
      setCoverImage(db, 'back', { image: { data: back, type: 'image/png', width: 2, height: 3 }, thumb: back }, now)
    })

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    expect(report.readableFailed).toEqual([])
    const bookDir = join(backupDir, report.folderName, 'Para ler', folderName)
    const path = join(bookDir, `${folderName} (PT).pdf`)
    // A capa e a contracapa: só a imagem, sem número; a folha de rosto continua sendo a 1.
    expect(await readPdfPages(path)).toEqual(['', 'O Último Dragão Camila', 'Capítulo 1 Era uma vez. 2', ''])
    const imagesOn = async (page: number) => extractImages(new Uint8Array(readFileSync(path)), page)
    expect((await imagesOn(1)).map((image) => [image.width, image.height])).toEqual([[4, 6]])
    expect((await imagesOn(4)).map((image) => [image.width, image.height])).toEqual([[2, 3]])
    // As imagens também ficam ao lado dos PDFs, para ver sem o Inkbound.
    expect([...readFileSync(join(bookDir, 'Capa.png'))]).toEqual([...front])
    expect([...readFileSync(join(bookDir, 'Contracapa.png'))]).toEqual([...back])
  })

  it('sem contracapa, o PDF não ganha a última página; imagem tirada não entra', async () => {
    const folderName = created(createBook(libraryDir, info))
    withBook(libraryDir, folderName, (db) => {
      const { sceneId } = addChapter(db, null)
      saveSceneText(db, sceneId, 'pt-BR', doc(paragraph(text('Era uma vez.'))))
      const png = tinyPng(4, 6)
      setCoverImage(db, 'front', { image: { data: png, type: 'image/png', width: 4, height: 6 }, thumb: png }, now)
      setCoverImage(db, 'back', { image: { data: png, type: 'image/png', width: 4, height: 6 }, thumb: png }, now)
      removeCoverImage(db, 'back', now)
    })

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    const bookDir = join(backupDir, report.folderName, 'Para ler', folderName)
    expect(await readPdfPages(join(bookDir, `${folderName} (PT).pdf`))).toEqual([
      '',
      'O Último Dragão Camila',
      'Capítulo 1 Era uma vez. 2'
    ])
    expect(existsSync(join(bookDir, 'Capa.png'))).toBe(true)
    expect(existsSync(join(bookDir, 'Contracapa.png'))).toBe(false)
  })

  it('o Stories Board (com fragmentos e contos) e o Commonplace num .txt', async () => {
    created(createBook(libraryDir, info))
    const quote = addFragment(libraryDir, {
      kind: 'quote',
      text: 'A esperança é a coisa com penas.',
      source: 'Emily Dickinson',
      meaning: ''
    })
    addFragment(libraryDir, { kind: 'word', text: 'petricor', source: '', meaning: 'cheiro de chuva' })
    const seed = addSeed(libraryDir, {
      title: '',
      premise: 'Um faroleiro recebe cartas endereçadas ao mar.',
      inspiration: 'Holocene — Bon Iver',
      size: 'short',
      fragmentIds: [quote.id]
    })
    openSeedStory(libraryDir, seed.id)
    saveSeedStoryText(libraryDir, seed.id, doc(paragraph(text('A primeira carta chegou numa '), text('terça', 'italic'), text('.'))))
    saveSeedStoryDetails(libraryDir, seed.id, { title: 'O Faroleiro', language: 'pt-BR' })

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    const content = readWindowsText(join(backupDir, report.folderName, 'Para ler', 'Stories Board e Commonplace.txt'))
    expectInOrder(content, [
      'Stories Board e Commonplace',
      'Stories Board',
      // A data da quest (o dia em que foi pregada), sempre com o ano.
      `Quest de ${questLongDate(seed.createdAt, { alwaysYear: true })} · Um faroleiro recebe cartas endereçadas ao mar.`,
      'Conto',
      'Um faroleiro recebe cartas endereçadas ao mar.',
      'Inspiração: Holocene — Bon Iver',
      'Fragmentos anexados:',
      '- A esperança é a coisa com penas. — Emily Dickinson',
      'Conto: O Faroleiro',
      'A primeira carta chegou numa terça.',
      'Commonplace',
      // Os mais novos primeiro.
      'Palavra',
      'petricor — cheiro de chuva',
      'Citação',
      'A esperança é a coisa com penas. — Emily Dickinson'
    ])
  })

  it('uma quest com várias inspirações leva todas, uma por linha (ajuste 28)', async () => {
    addSeed(libraryDir, {
      title: '',
      premise: 'Um faroleiro.',
      inspiration: 'Full Bloom - https://youtu.be/x?si=1\nUma cena no ônibus',
      size: null,
      fragmentIds: []
    })
    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)
    const content = readWindowsText(join(backupDir, report.folderName, 'Para ler', 'Stories Board e Commonplace.txt'))
    expect(content).toContain('Inspirações:\n- Full Bloom - https://youtu.be/x?si=1\n- Uma cena no ônibus')
  })

  it('quadro e Commonplace vazios também ganham o .txt, dizendo que estão vazios', async () => {
    created(createBook(libraryDir, info))
    addFragment(libraryDir, { kind: 'phrase', text: 'Só uma frase.', source: '', meaning: '' })

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    const content = readWindowsText(join(backupDir, report.folderName, 'Para ler', 'Stories Board e Commonplace.txt'))
    expect(content).toContain('\nO quadro está vazio.\n')
    expect(content).toContain('\nFrase\nSó uma frase.\n')
  })

  it('LEIA PRIMEIRO.txt explica cada pasta, como restaurar e o formato dos dados', async () => {
    created(createBook(libraryDir, info))

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    const readme = readWindowsText(join(backupDir, report.folderName, README_FILE_NAME))
    expect(readme).toContain('"Para ler"')
    expect(readme).toContain('"<livro> (PT).pdf"')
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

  it('backup.json lista os arquivos da cópia legível de cada livro', async () => {
    const folderName = bookWithText()

    const report = await createBackup(libraryDir, backupDir, TEST_PDF_FONTS, now, AUTHOR)

    const manifest = JSON.parse(readFileSync(join(backupDir, report.folderName, 'backup.json'), 'utf8'))
    expect(manifest.books[0].folderName).toBe(folderName)
    expect(manifest.books[0].readable).toEqual([
      'O Último Dragão (PT).txt',
      'O Último Dragão (EN).txt',
      'O Último Dragão (PT).pdf',
      'O Último Dragão (EN).pdf'
    ])
  })
})
