import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ItemKind, StructureNode } from '../../shared/manuscript'
import type { RichTextDoc, RichTextNode } from '../../shared/rich-text'
import { getBook } from '../repositories/book-repo'
import { createBookFile } from '../storage/book-file'
import { removeTempDir } from '../test-helpers'
import { addChapter, addPart, addScene, renameItem, saveSceneText, trashItem } from './manuscript-service'
import { openLibraryFile } from '../storage/library-file'
import { addSeed, openSeedStory, saveSeedStoryDetails, saveSeedStoryText } from './library-data-service'
import {
  bookToMarkdown,
  docToMarkdown,
  exportBookMarkdown,
  exportSeedStoriesMarkdown,
  type SceneTextForExport
} from './markdown-export'

// Ajudantes para montar textos do editor.
const text = (value: string, ...marks: string[]): RichTextNode => ({
  type: 'text',
  text: value,
  ...(marks.length ? { marks: marks.map((type) => ({ type })) } : {})
})
const paragraph = (...content: RichTextNode[]): RichTextNode => ({ type: 'paragraph', content })
const doc = (...paragraphs: RichTextNode[]): RichTextDoc => ({ type: 'doc', content: paragraphs })
const simple = (...lines: string[]): RichTextDoc => doc(...lines.map((line) => paragraph(text(line))))

describe('docToMarkdown', () => {
  it('um parágrafo por bloco; parágrafos vazios ficam de fora', () => {
    expect(docToMarkdown(doc(paragraph(text('Um.')), paragraph(), paragraph(text('Dois.'))))).toBe('Um.\n\nDois.')
  })

  it('negrito, itálico e sublinhado', () => {
    const result = docToMarkdown(
      doc(paragraph(text('Era '), text('Luna', 'bold'), text(' e '), text('Kael', 'italic'), text(' e '), text('Mira', 'underline')))
    )
    expect(result).toBe('Era **Luna** e *Kael* e <u>Mira</u>')
  })

  it('marcas que continuam entre trechos não fecham e reabrem; uma dentro da outra se encaixa', () => {
    expect(docToMarkdown(doc(paragraph(text('pala', 'bold'), text('vra', 'bold'))))).toBe('**palavra**')
    expect(docToMarkdown(doc(paragraph(text('forte ', 'bold'), text('e torto', 'bold', 'italic'), text('.'))))).toBe(
      '**forte *e torto***.'
    )
  })

  it('espaços ficam fora das marcas (senão o Markdown não reconhece)', () => {
    expect(docToMarkdown(doc(paragraph(text('a'), text(' negrito ', 'bold'), text('b'))))).toBe('a **negrito** b')
  })

  it('quebra de linha (Shift+Enter) vira barra invertida no fim da linha', () => {
    const letter = doc(paragraph(text('Querida Mira,', 'italic'), { type: 'hardBreak' }, text('volto amanhã.')))
    expect(docToMarkdown(letter)).toBe('*Querida Mira,*\\\nvolto amanhã.')
  })

  it('caracteres de formatação digitados no texto são protegidos', () => {
    expect(docToMarkdown(simple('* * *'))).toBe('\\* \\* \\*')
    expect(docToMarkdown(simple('# não é título'))).toBe('\\# não é título')
    expect(docToMarkdown(simple('- nem lista'))).toBe('\\- nem lista')
    expect(docToMarkdown(simple('1984. Foi o ano.'))).toBe('1984\\. Foi o ano.')
    expect(docToMarkdown(simple('snake_case e <tag> e [link]'))).toBe('snake\\_case e \\<tag\\> e \\[link\\]')
    expect(docToMarkdown(simple('    recuado'))).toBe('recuado') // 4 espaços virariam bloco de código
  })

  it('a linha que separa ideias vira "---"; um "---" escrito como texto fica protegido', () => {
    expect(docToMarkdown(doc(paragraph(text('Antes.')), { type: 'horizontalRule' }, paragraph(text('Depois.'))))).toBe(
      'Antes.\n\n---\n\nDepois.'
    )
    expect(docToMarkdown(simple('---'))).toBe('\\---')
  })
})

describe('bookToMarkdown', () => {
  function node(id: string, kind: ItemKind, number: number, children: StructureNode[] = [], title = ''): StructureNode {
    return { id, kind, number, title, wordCount: 0, children }
  }
  const texts: Record<string, SceneTextForExport> = {
    s1: simple('Primeiro capítulo.'),
    s2: simple('Cena um.'),
    s3: simple('Cena dois.'),
    s4: 'unreadable'
  }
  const nodes = [
    node('p1', 'part', 1, [node('c1', 'chapter', 1, [node('s1', 'scene', 1)], 'O Começo')], 'A Partida'),
    node('c2', 'chapter', 2, [node('s2', 'scene', 1), node('s3', 'scene', 2, [], 'No mercado')]),
    node('c3', 'chapter', 3, [node('s4', 'scene', 1)]),
    node('c4', 'chapter', 4, [node('s5', 'scene', 1)])
  ]

  it('títulos por nível, cenas só quando são mais de uma, aviso no texto ilegível', () => {
    const markdown = bookToMarkdown({
      title: 'O Último Dragão',
      author: 'Camila',
      language: 'pt-BR',
      nodes,
      textOf: (id) => texts[id] ?? null
    })
    expect(markdown).toBe(
      [
        '# O Último Dragão',
        '*Camila*',
        '## Parte I · A Partida',
        '### Capítulo 1 · O Começo',
        'Primeiro capítulo.',
        '## Capítulo 2',
        '### Cena 1',
        'Cena um.',
        '### Cena 2 · No mercado',
        'Cena dois.',
        '## Capítulo 3',
        '\\[Este texto não pôde ser lido.\\]',
        '## Capítulo 4'
      ].join('\n\n') + '\n'
    )
  })

  it('rótulos no idioma do texto; sem autor, sem a linha do autor', () => {
    const markdown = bookToMarkdown({ title: 'Moonfall', author: '  ', language: 'en-US', nodes, textOf: () => null })
    expect(markdown.split('\n\n').slice(0, 4)).toEqual(['# Moonfall', '## Part I · A Partida', '### Chapter 1 · O Começo', '## Chapter 2'])
  })
})

describe('exportBookMarkdown', () => {
  let dir: string
  let db: DatabaseSync

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
    db = createBookFile(join(dir, 'livro.inkbound'), {
      title: 'O Último Dragão',
      genre: '',
      languages: ['pt-BR', 'en-US'],
      coverColor: 'green'
    })
  })

  afterEach(async () => {
    db.close()
    await removeTempDir(dir)
  })

  it('um Markdown por idioma do livro, sem o que está na lixeira', () => {
    const partId = addPart(db)
    const kept = addChapter(db, partId)
    const removed = addChapter(db, null)
    renameItem(db, kept.chapterId, 'pt-BR', 'O Começo')
    renameItem(db, kept.chapterId, 'en-US', 'The Beginning')
    saveSceneText(db, kept.sceneId, 'pt-BR', simple('O quarto estava em silêncio.'))
    saveSceneText(db, kept.sceneId, 'en-US', simple('The room was silent.'))
    saveSceneText(db, removed.sceneId, 'pt-BR', simple('Texto excluído.'))
    trashItem(db, removed.chapterId)
    const second = addScene(db, kept.chapterId)
    trashItem(db, second) // cena na lixeira: o capítulo volta a ter uma cena só

    const [pt, en] = exportBookMarkdown(db, { ...getBook(db)!, author: 'Camila' })
    expect(pt).toEqual({
      language: 'pt-BR',
      markdown: '# O Último Dragão\n\n*Camila*\n\n## Parte I\n\n### Capítulo 1 · O Começo\n\nO quarto estava em silêncio.\n'
    })
    expect(en?.markdown).toContain('### Chapter 1 · The Beginning\n\nThe room was silent.')
    expect(pt?.markdown).not.toContain('excluído')
  })
})

describe('exportSeedStoriesMarkdown', () => {
  let dir: string

  beforeEach(() => {
    dir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
  })

  afterEach(async () => {
    await removeTempDir(join(dir, '..'))
  })

  const seedIdea = (premise: string, title = '') => ({ title, premise, size: 'short', fragmentIds: [] })

  function storiesNow() {
    const db = openLibraryFile(dir)
    try {
      return exportSeedStoriesMarkdown(db)
    } finally {
      db.close()
    }
  }

  it('nome: título do conto; sem ele, o da seed; sem nenhum, as primeiras palavras da ideia', () => {
    const one = addSeed(dir, seedIdea('Ideia um.', 'Seed Um'))
    openSeedStory(dir, one.id)
    saveSeedStoryText(dir, one.id, simple('Texto um.'))
    saveSeedStoryDetails(dir, one.id, { title: 'Conto Um', language: 'pt-BR' })

    const two = addSeed(dir, seedIdea('Ideia dois.', 'Seed Dois'))
    openSeedStory(dir, two.id)
    saveSeedStoryText(dir, two.id, simple('Texto dois.'))

    const three = addSeed(dir, seedIdea('Pescadores que só saem à noite, e o que voltou ao meio-dia.'))
    openSeedStory(dir, three.id)
    saveSeedStoryText(dir, three.id, simple('Texto três.'))

    expect(storiesNow().map((story) => story.name).sort()).toEqual([
      'Conto Um',
      'Pescadores que só saem à noite, e o que voltou…',
      'Seed Dois'
    ])
  })

  it('título, a ideia e a inspiração em itálico e o texto, com a formatação; contos vazios ficam de fora', () => {
    const seed = addSeed(dir, { ...seedIdea('Um *faroleiro* e o mar.'), inspiration: 'Holocene — Bon Iver' })
    openSeedStory(dir, seed.id)
    saveSeedStoryText(dir, seed.id, doc(paragraph(text('A primeira '), text('carta', 'bold'), text(' chegou.'))))
    saveSeedStoryDetails(dir, seed.id, { title: 'O Faroleiro', language: 'pt-BR' })
    openSeedStory(dir, addSeed(dir, seedIdea('Sem texto ainda.')).id)

    expect(storiesNow()).toEqual([
      {
        name: 'O Faroleiro',
        content:
          '# O Faroleiro\n\n*Ideia: Um \\*faroleiro\\* e o mar.*\n\n*Inspiração: Holocene — Bon Iver*\n\nA primeira **carta** chegou.\n'
      }
    ])
  })
})
