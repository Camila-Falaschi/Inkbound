import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BookInfo } from '../../shared/book'
import type { StructureNode } from '../../shared/manuscript'
import type { RichTextDoc } from '../../shared/rich-text'
import { getBook } from '../repositories/book-repo'
import { createBookFile } from '../storage/book-file'
import { removeTempDir } from '../test-helpers'
import {
  addChapter,
  addPart,
  addScene,
  canContain,
  getManuscriptStats,
  getSceneText,
  getStructure,
  getSceneHistory,
  getSceneVersion,
  getTrashSummary,
  listTrash,
  nameCurrentVersion,
  restoreSceneVersion,
  moveItem,
  moveItemTo,
  renameItem,
  restoreItem,
  saveSceneText,
  StructureError,
  trashItem
} from './manuscript-service'

const info: BookInfo = {
  title: 'O Último Dragão',
  author: 'Camila',
  genre: 'Fantasia',
  languages: ['pt-BR', 'en-US'],
  coverColor: 'green'
}

let dir: string
let db: DatabaseSync

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  db = createBookFile(join(dir, 'livro.inkbound'), info)
})

afterEach(async () => {
  db.close()
  await removeTempDir(dir)
})

// Resumo legível da árvore, ex.: ["Parte 1", "  Capítulo 1 · O Começo", "    Cena 1"]
function outline(nodes: StructureNode[], depth = 0): string[] {
  const names = { part: 'Parte', chapter: 'Capítulo', scene: 'Cena' }
  return nodes.flatMap((node) => [
    `${'  '.repeat(depth)}${names[node.kind]} ${node.number}${node.title ? ` · ${node.title}` : ''}`,
    ...outline(node.children, depth + 1)
  ])
}

const tree = (language: 'pt-BR' | 'en-US' = 'pt-BR') => outline(getStructure(db, language))

// O editor ainda não existe: as palavras são gravadas direto, só para testar as somas.
function setWords(sceneId: string, language: string, words: number): void {
  db.prepare(
    `INSERT INTO item_text (item_id, language, word_count, updated_at) VALUES (?, ?, ?, '2026-10-03')
     ON CONFLICT (item_id, language) DO UPDATE SET word_count = excluded.word_count`
  ).run(sceneId, language, words)
}

describe('canContain', () => {
  it('raiz: partes e capítulos; parte: capítulos; capítulo: cenas; cena: nada', () => {
    expect(canContain(null, 'part')).toBe(true)
    expect(canContain(null, 'chapter')).toBe(true)
    expect(canContain(null, 'scene')).toBe(false)
    expect(canContain('part', 'chapter')).toBe(true)
    expect(canContain('part', 'part')).toBe(false)
    expect(canContain('part', 'scene')).toBe(false)
    expect(canContain('chapter', 'scene')).toBe(true)
    expect(canContain('chapter', 'chapter')).toBe(false)
    expect(canContain('scene', 'scene')).toBe(false)
  })
})

describe('criar', () => {
  it('um livro novo não tem estrutura', () => {
    expect(getStructure(db, 'pt-BR')).toEqual([])
  })

  it('capítulo novo já nasce com a primeira cena', () => {
    addChapter(db, null)
    expect(tree()).toEqual(['Capítulo 1', '  Cena 1'])
  })

  it('capítulos são numerados no livro todo; cenas, dentro do capítulo', () => {
    const part1 = addPart(db)
    const { chapterId } = addChapter(db, part1)
    addScene(db, chapterId)
    addChapter(db, part1)
    const part2 = addPart(db)
    addChapter(db, part2)

    expect(tree()).toEqual([
      'Parte 1',
      '  Capítulo 1',
      '    Cena 1',
      '    Cena 2',
      '  Capítulo 2',
      '    Cena 1',
      'Parte 2',
      '  Capítulo 3',
      '    Cena 1'
    ])
  })

  it('recusa o que a estrutura não permite, sem gravar nada', () => {
    const { chapterId, sceneId } = addChapter(db, null)
    expect(() => addChapter(db, chapterId)).toThrow(StructureError) // capítulo dentro de capítulo
    expect(() => addScene(db, sceneId)).toThrow(StructureError) // cena dentro de cena
    expect(() => addScene(db, 'não-existe')).toThrow(StructureError)
    expect(tree()).toEqual(['Capítulo 1', '  Cena 1'])
  })
})

describe('títulos', () => {
  it('cada idioma tem o seu título; mudar um não muda o outro', () => {
    const { chapterId } = addChapter(db, null)
    renameItem(db, chapterId, 'pt-BR', 'O Começo')
    renameItem(db, chapterId, 'en-US', '  The Beginning  ')

    expect(tree('pt-BR')).toEqual(['Capítulo 1 · O Começo', '  Cena 1'])
    expect(tree('en-US')).toEqual(['Capítulo 1 · The Beginning', '  Cena 1'])

    renameItem(db, chapterId, 'pt-BR', 'O Início')
    expect(tree('en-US')[0]).toBe('Capítulo 1 · The Beginning')
  })
})

describe('mover', () => {
  it('sobe e desce entre os irmãos; na ponta, não faz nada', () => {
    const a = addChapter(db, null).chapterId
    const b = addChapter(db, null).chapterId
    renameItem(db, a, 'pt-BR', 'A')
    renameItem(db, b, 'pt-BR', 'B')

    expect(moveItem(db, b, 'up')).toBe(true)
    expect(tree().filter((line) => !line.includes('Cena'))).toEqual(['Capítulo 1 · B', 'Capítulo 2 · A'])
    expect(moveItem(db, b, 'up')).toBe(false) // já é o primeiro
    expect(moveItem(db, a, 'down')).toBe(false) // já é o último
  })

  it('leva um capítulo para dentro de uma parte (entra no fim) e uma cena para outro capítulo', () => {
    const one = addChapter(db, null)
    const two = addChapter(db, null)
    const part = addPart(db)
    moveItemTo(db, one.chapterId, part)
    moveItemTo(db, two.sceneId, one.chapterId)

    expect(tree()).toEqual(['Capítulo 1', 'Parte 1', '  Capítulo 2', '    Cena 1', '    Cena 2'])
  })

  it('recusa lugares que a estrutura não permite', () => {
    const { chapterId, sceneId } = addChapter(db, null)
    const part = addPart(db)
    expect(() => moveItemTo(db, sceneId, null)).toThrow(StructureError) // cena na raiz
    expect(() => moveItemTo(db, part, chapterId)).toThrow(StructureError) // parte dentro de capítulo
  })
})

describe('lixeira', () => {
  it('excluir um capítulo esconde ele e as cenas; desfazer traz tudo de volta no mesmo lugar', () => {
    const one = addChapter(db, null)
    addScene(db, one.chapterId)
    addChapter(db, null)

    const deletedAt = trashItem(db, one.chapterId)
    expect(tree()).toEqual(['Capítulo 1', '  Cena 1'])

    restoreItem(db, one.chapterId, deletedAt)
    expect(tree()).toEqual(['Capítulo 1', '  Cena 1', '  Cena 2', 'Capítulo 2', '  Cena 1'])
  })

  it('desfazer não traz de volta o que já estava na lixeira antes', () => {
    const { chapterId, sceneId } = addChapter(db, null)
    addScene(db, chapterId)
    trashItem(db, sceneId, new Date('2026-10-03T10:00:00Z')) // cena excluída antes
    const deletedAt = trashItem(db, chapterId, new Date('2026-10-03T11:00:00Z'))

    restoreItem(db, chapterId, deletedAt)
    expect(tree()).toEqual(['Capítulo 1', '  Cena 1']) // só a cena que não tinha sido excluída
  })

  it('a última cena de um capítulo não sai sozinha (o texto do capítulo mora nela)', () => {
    const { chapterId, sceneId } = addChapter(db, null)
    expect(() => trashItem(db, sceneId)).toThrow(StructureError)

    const second = addScene(db, chapterId)
    trashItem(db, sceneId) // com duas cenas, uma pode sair
    expect(tree()).toEqual(['Capítulo 1', '  Cena 1'])
    expect(() => trashItem(db, second)).toThrow(StructureError)
  })
})

describe('números do livro', () => {
  it('conta capítulos e soma palavras por idioma, sem a lixeira', () => {
    const one = addChapter(db, null)
    const two = addChapter(db, null)
    setWords(one.sceneId, 'pt-BR', 1200)
    setWords(one.sceneId, 'en-US', 1100)
    setWords(two.sceneId, 'pt-BR', 800)

    expect(getManuscriptStats(db, ['pt-BR', 'en-US'])).toEqual({
      words: 2000,
      chapters: 2,
      wordsByLanguage: [
        { language: 'pt-BR', words: 2000 },
        { language: 'en-US', words: 1100 }
      ]
    })

    trashItem(db, two.chapterId)
    expect(getManuscriptStats(db, ['pt-BR']).words).toBe(1200)
    expect(getManuscriptStats(db, ['pt-BR']).chapters).toBe(1)
  })

  it('a árvore soma as palavras: cena → capítulo → parte', () => {
    const part = addPart(db)
    const { chapterId, sceneId } = addChapter(db, part)
    const second = addScene(db, chapterId)
    setWords(sceneId, 'pt-BR', 300)
    setWords(second, 'pt-BR', 200)

    const [partNode] = getStructure(db, 'pt-BR')
    expect(partNode?.wordCount).toBe(500)
    expect(partNode?.children[0]?.wordCount).toBe(500)
    expect(partNode?.children[0]?.children.map((scene) => scene.wordCount)).toEqual([300, 200])
  })
})

describe('texto das cenas', () => {
  // Documento do editor com um parágrafo por texto.
  const text = (...paragraphs: string[]): RichTextDoc => ({
    type: 'doc',
    content: paragraphs.map((paragraph) => ({ type: 'paragraph', content: [{ type: 'text', text: paragraph }] }))
  })

  it('cena nova ainda não tem texto', () => {
    const { sceneId } = addChapter(db, null)
    expect(getSceneText(db, sceneId, 'pt-BR')).toEqual({ doc: null, wordCount: 0 })
  })

  it('grava, lê de volta e conta as palavras (que aparecem na árvore)', () => {
    const { sceneId } = addChapter(db, null)
    const doc = text('O quarto estava em silêncio.', 'Ela olhou para a janela.')
    expect(saveSceneText(db, sceneId, 'pt-BR', doc)).toBe(10)
    expect(getSceneText(db, sceneId, 'pt-BR')).toEqual({ doc, wordCount: 10 })
    expect(getStructure(db, 'pt-BR')[0]?.wordCount).toBe(10)
  })

  it('cada idioma tem o seu texto, e o título não se perde ao gravar', () => {
    const { sceneId } = addChapter(db, null)
    renameItem(db, sceneId, 'pt-BR', 'No mercado')
    saveSceneText(db, sceneId, 'pt-BR', text('Era uma vez'))
    saveSceneText(db, sceneId, 'en-US', text('Once upon a time'))
    expect(getSceneText(db, sceneId, 'pt-BR').wordCount).toBe(3)
    expect(getSceneText(db, sceneId, 'en-US').wordCount).toBe(4)
    expect(tree()).toEqual(['Capítulo 1', '  Cena 1 · No mercado'])
  })

  it('gravar um texto marca o livro como editado', () => {
    const { sceneId } = addChapter(db, null)
    saveSceneText(db, sceneId, 'pt-BR', text('Agora'), new Date('2030-01-02T03:04:05Z'))
    expect(getBook(db)?.updatedAt).toBe('2030-01-02T03:04:05.000Z')
  })

  it('só cenas têm texto', () => {
    const { chapterId } = addChapter(db, null)
    expect(() => saveSceneText(db, chapterId, 'pt-BR', text('Não'))).toThrow(StructureError)
    expect(() => getSceneText(db, 'não-existe', 'pt-BR')).toThrow(StructureError)
  })

  it('o texto de uma cena excluída ainda é salvo e volta com o Desfazer', () => {
    const { chapterId, sceneId } = addChapter(db, null)
    const deletedAt = trashItem(db, chapterId)
    saveSceneText(db, sceneId, 'pt-BR', text('Escrito por último'))
    restoreItem(db, chapterId, deletedAt)
    expect(getSceneText(db, sceneId, 'pt-BR').wordCount).toBe(3)
  })

  it('texto danificado no banco dá erro (e não vira página em branco)', () => {
    const { sceneId } = addChapter(db, null)
    db.prepare(
      `INSERT INTO item_text (item_id, language, body, updated_at) VALUES (?, 'pt-BR', '{quebrado', '2026-10-05')`
    ).run(sceneId)
    expect(() => getSceneText(db, sceneId, 'pt-BR')).toThrow('danificado')
  })
})

describe('o que vai junto na exclusão', () => {
  const languages = ['pt-BR', 'en-US'] as const

  it('capítulo: cenas e palavras por idioma, idiomas do livro na ordem dele', () => {
    const { chapterId, sceneId } = addChapter(db, null)
    const second = addScene(db, chapterId)
    setWords(sceneId, 'en-US', 40)
    setWords(sceneId, 'pt-BR', 100)
    setWords(second, 'pt-BR', 23)
    expect(getTrashSummary(db, chapterId, [...languages])).toEqual({
      chapters: 1,
      scenes: 2,
      wordsByLanguage: [
        { language: 'pt-BR', words: 123 },
        { language: 'en-US', words: 40 }
      ]
    })
  })

  it('parte: conta capítulos e cenas de dentro; o que já estava na lixeira fica de fora', () => {
    const partId = addPart(db)
    const one = addChapter(db, partId)
    const two = addChapter(db, partId)
    setWords(one.sceneId, 'pt-BR', 10)
    setWords(two.sceneId, 'pt-BR', 5)
    trashItem(db, two.chapterId)
    expect(getTrashSummary(db, partId, [...languages])).toEqual({
      chapters: 1,
      scenes: 1,
      wordsByLanguage: [{ language: 'pt-BR', words: 10 }]
    })
  })

  it('item sem texto: lista de palavras vazia; idioma fora do livro aparece no fim', () => {
    const { chapterId, sceneId } = addChapter(db, null)
    expect(getTrashSummary(db, chapterId, ['pt-BR']).wordsByLanguage).toEqual([])
    setWords(sceneId, 'en-US', 7) // o livro só tem português agora, mas o texto em inglês continua guardado
    setWords(sceneId, 'pt-BR', 3)
    expect(getTrashSummary(db, sceneId, ['pt-BR'])).toEqual({
      chapters: 0,
      scenes: 1,
      wordsByLanguage: [
        { language: 'pt-BR', words: 3 },
        { language: 'en-US', words: 7 }
      ]
    })
  })
})

describe('lixeira do livro (tela)', () => {
  const languages = ['pt-BR', 'en-US'] as const
  const say = (text: string): RichTextDoc => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }]
  })
  const at = (time: string) => new Date(`2026-10-06T${time}:00Z`)

  it('lixeira vazia: nenhuma entrada', () => {
    addChapter(db, null)
    expect(listTrash(db, 'pt-BR', [...languages])).toEqual([])
  })

  it('uma entrada por exclusão, a mais recente primeiro, com título, contas e primeiras palavras', () => {
    const one = addChapter(db, null)
    const two = addChapter(db, null)
    const extra = addScene(db, two.chapterId)
    renameItem(db, two.chapterId, 'pt-BR', 'A Estrada')
    saveSceneText(db, two.sceneId, 'pt-BR', say('Ela olhou para a janela.'))
    saveSceneText(db, extra, 'en-US', say('She looked away.'))
    trashItem(db, one.chapterId, at('09:00'))
    trashItem(db, two.chapterId, at('14:20'))

    const entries = listTrash(db, 'pt-BR', [...languages])
    expect(entries.map((entry) => entry.id)).toEqual([two.chapterId, one.chapterId])
    expect(entries[0]).toEqual({
      id: two.chapterId,
      kind: 'chapter',
      title: 'A Estrada',
      parentId: null,
      deletedAt: at('14:20').toISOString(),
      summary: {
        chapters: 1,
        scenes: 2,
        wordsByLanguage: [
          { language: 'pt-BR', words: 5 },
          { language: 'en-US', words: 3 }
        ]
      },
      snippet: 'Ela olhou para a janela.'
    })
    expect(entries[1]).toMatchObject({ title: '', snippet: '', summary: { scenes: 1, wordsByLanguage: [] } })
    // Em inglês: título vazio, primeiras palavras da cena que tem texto em inglês.
    expect(listTrash(db, 'en-US', [...languages])[0]).toMatchObject({ title: '', snippet: 'She looked away.' })
  })

  it('o que estava dentro de algo também excluído só aparece depois que o pai volta', () => {
    const { chapterId } = addChapter(db, null)
    const second = addScene(db, chapterId)
    trashItem(db, second, at('10:00')) // a cena sai antes
    const chapterDeletedAt = trashItem(db, chapterId, at('11:00')) // depois, o capítulo

    expect(listTrash(db, 'pt-BR', [...languages]).map((entry) => entry.id)).toEqual([chapterId])
    expect(listTrash(db, 'pt-BR', [...languages])[0]?.summary.scenes).toBe(1) // só a cena que saiu junto

    restoreItem(db, chapterId, chapterDeletedAt)
    const [scene] = listTrash(db, 'pt-BR', [...languages])
    expect(scene).toMatchObject({ id: second, kind: 'scene', parentId: chapterId })
    expect(tree()).toEqual(['Capítulo 1', '  Cena 1'])
  })

  it('primeiras palavras: uma linha só, cortada perto de 160 caracteres', () => {
    const { chapterId, sceneId } = addChapter(db, null)
    addChapter(db, null)
    const long = Array.from({ length: 60 }, (_, index) => `palavra${index}`).join(' ')
    saveSceneText(db, sceneId, 'pt-BR', say(long))
    trashItem(db, chapterId)
    const [entry] = listTrash(db, 'pt-BR', [...languages])
    expect(entry?.snippet.endsWith('…')).toBe(true)
    expect(entry?.snippet.length).toBeLessThanOrEqual(161)
    expect(entry?.snippet.startsWith('palavra0 palavra1')).toBe(true)
  })
})

describe('histórico de versões', () => {
  const say = (text: string): RichTextDoc => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }]
  })
  const at = (time: string) => new Date(`2026-10-07T${time}:00Z`)
  const history = (sceneId: string) => getSceneHistory(db, sceneId, 'pt-BR')

  it('o primeiro texto não gera versão (não havia nada antes)', () => {
    const { sceneId } = addChapter(db, null)
    saveSceneText(db, sceneId, 'pt-BR', say('Primeira frase.'), at('10:00'))
    expect(history(sceneId).versions).toEqual([])
    expect(history(sceneId).current?.wordCount).toBe(2)
  })

  it('guarda o texto de antes no começo da sessão e depois uma vez por hora', () => {
    const { sceneId } = addChapter(db, null)
    saveSceneText(db, sceneId, 'pt-BR', say('Versão um.'), at('09:00'))
    saveSceneText(db, sceneId, 'pt-BR', say('Versão dois aqui.'), at('10:00')) // guarda "Versão um."
    saveSceneText(db, sceneId, 'pt-BR', say('Versão três aqui agora.'), at('10:30')) // menos de 1 hora: não guarda
    saveSceneText(db, sceneId, 'pt-BR', say('Versão quatro.'), at('11:05')) // guarda "Versão três..."

    const versions = history(sceneId).versions
    expect(versions.map((version) => [version.createdAt, version.wordCount, version.reason])).toEqual([
      [at('11:05').toISOString(), 4, 'auto'],
      [at('10:00').toISOString(), 2, 'auto']
    ])
    expect(getSceneVersion(db, sceneId, 'pt-BR', versions[1]!.id)).toEqual(say('Versão um.'))
  })

  it('não repete uma versão igual à última, nem guarda texto vazio', () => {
    const { sceneId } = addChapter(db, null)
    saveSceneText(db, sceneId, 'pt-BR', say(''), at('09:00'))
    saveSceneText(db, sceneId, 'pt-BR', say('Algo.'), at('10:00')) // o texto de antes estava vazio
    expect(history(sceneId).versions).toEqual([])

    nameCurrentVersion(db, sceneId, 'pt-BR', 'Marco', at('10:01'))
    saveSceneText(db, sceneId, 'pt-BR', say('Algo mais.'), at('12:00')) // igual à versão "Marco": não repete
    expect(history(sceneId).versions.map((version) => version.name)).toEqual(['Marco'])
  })

  it('dar nome à versão atual; nome e texto são obrigatórios', () => {
    const { sceneId } = addChapter(db, null)
    expect(() => nameCurrentVersion(db, sceneId, 'pt-BR', 'Cedo demais')).toThrow('vazio')
    saveSceneText(db, sceneId, 'pt-BR', say('O quarto estava em silêncio.'))
    expect(() => nameCurrentVersion(db, sceneId, 'pt-BR', '   ')).toThrow(StructureError)
    expect(() => nameCurrentVersion(db, sceneId, 'pt-BR', 'x'.repeat(81))).toThrow(StructureError)

    nameCurrentVersion(db, sceneId, 'pt-BR', '  Antes da revisão  ')
    expect(history(sceneId).versions).toMatchObject([{ name: 'Antes da revisão', reason: 'named', wordCount: 5 }])
  })

  it('restaurar volta o texto e guarda o atual como "antes de restaurar"', () => {
    const { sceneId } = addChapter(db, null)
    saveSceneText(db, sceneId, 'pt-BR', say('Primeiro rascunho.'), at('09:00'))
    const draft = nameCurrentVersion(db, sceneId, 'pt-BR', 'Rascunho', at('09:01'))
    saveSceneText(db, sceneId, 'pt-BR', say('Texto revisado bem diferente.'), at('09:30'))

    restoreSceneVersion(db, sceneId, 'pt-BR', draft, at('09:40'))

    expect(getSceneText(db, sceneId, 'pt-BR')).toEqual({ doc: say('Primeiro rascunho.'), wordCount: 2 })
    expect(getStructure(db, 'pt-BR')[0]?.wordCount).toBe(2) // a árvore acompanha
    const [beforeRestore] = history(sceneId).versions
    expect(beforeRestore).toMatchObject({ reason: 'before-restore', wordCount: 4 })
    expect(getSceneVersion(db, sceneId, 'pt-BR', beforeRestore!.id)).toEqual(say('Texto revisado bem diferente.'))
  })

  it('versão de outro texto ou de outro idioma não serve', () => {
    const one = addChapter(db, null)
    const two = addChapter(db, null)
    saveSceneText(db, one.sceneId, 'pt-BR', say('Um.'))
    const version = nameCurrentVersion(db, one.sceneId, 'pt-BR', 'Um')
    expect(() => getSceneVersion(db, two.sceneId, 'pt-BR', version)).toThrow('não encontrada')
    expect(() => getSceneVersion(db, one.sceneId, 'en-US', version)).toThrow('não encontrada')
    expect(() => restoreSceneVersion(db, two.sceneId, 'pt-BR', version)).toThrow('não encontrada')
    expect(history(two.sceneId).current).toBeNull()
  })
})
