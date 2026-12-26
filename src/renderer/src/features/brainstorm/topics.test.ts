import { history, undo } from '@tiptap/pm/history'
import { EditorState, TextSelection } from '@tiptap/pm/state'
import { Editor } from '@tiptap/react'
import { describe, expect, it } from 'vitest'
import type { RichTextDoc, RichTextNode } from '../../../../shared/rich-text'
import { fitsSchema, MANUSCRIPT_SCHEMA } from '../manuscript/extensions'
import { BRAINSTORM_SCHEMA } from './reused-mark'
import { sliceForManuscript } from './selection'
import { dropPlace, findMatches, outline, stepPlace } from './topics'
import { moveSection, nameSection, showOnly, Topics, topicsState } from './topics-extension'

const p = (text = ''): RichTextNode => ({ type: 'paragraph', ...(text ? { content: [{ type: 'text', text }] } : {}) })
const t = (text = ''): RichTextNode => ({ ...p(text), type: 'topic' })
const line: RichTextNode = { type: 'horizontalRule' }
const json = (...content: RichTextNode[]): RichTextDoc => ({ type: 'doc', content })
const doc = (...content: RichTextNode[]) => BRAINSTORM_SCHEMA.nodeFromJSON(json(...content))
const names = (node: ReturnType<typeof doc>) => outline(node).map((s) => `${s.inside ? '  ' : ''}${s.kind}: ${s.title}`)

// Um editor de mentira, só com o estado (os testes não têm tela).
function fakeEditor(...content: RichTextNode[]) {
  const plugins = Topics.config.addProseMirrorPlugins!.call({} as never)
  const editor = {
    state: EditorState.create({ doc: doc(...content), plugins: [...plugins, history()] }),
    schema: BRAINSTORM_SCHEMA,
    isEditable: true,
    isDestroyed: false,
    view: {
      dispatch: (tr: EditorState['tr']) => {
        editor.state = editor.state.apply(tr)
      },
      focus: () => {},
      nodeDOM: () => null
    }
  }
  return editor as typeof editor & Editor
}
const texts = (editor: { state: EditorState }) => {
  const out: string[] = []
  editor.state.doc.forEach((block) => out.push(block.type.name === 'horizontalRule' ? '---' : block.textContent))
  return out
}

const BOOK = [p('Ideia solta'), t('Personagens'), p('Luna'), line, p('O irmão dela'), t('O final'), p('A torre cai'), p()]

// Alguns módulos leem "HTMLElement" ao rolar; aqui não há tela.
globalThis.HTMLElement ??= class {} as never

describe('outline', () => {
  it('começo, temas e, dentro deles, as partes separadas pela linha', () => {
    expect(names(doc(...BOOK))).toEqual([
      'start: Ideia solta',
      'topic: Personagens',
      '  part: O irmão dela',
      'topic: O final'
    ])
  })

  it('sem nenhum título, as linhas já dividem o texto', () => {
    expect(names(doc(p('Um'), line, p('Dois'), line, line, p(), p('Três')))).toEqual(['start: Um', 'part: Dois', 'part: Três'])
  })

  it('uma linha sem texto depois não vira parte; o vazio não tem índice', () => {
    expect(names(doc(p(), t('A'), p('a'), line, p(), t('B'), line))).toEqual(['topic: A', 'topic: B'])
    expect(names(doc(p()))).toEqual([])
  })

  it('o tema vai até o próximo tema, com as partes; a parte, até a próxima divisão', () => {
    const [start, topic, part, last] = outline(doc(...BOOK))
    expect(start!.to).toBe(topic!.from)
    expect(topic!.to).toBe(last!.from)
    expect(part!.to).toBe(last!.from)
    expect(last!.to).toBe(doc(...BOOK).content.size)
  })
})

describe('mudar a ordem', () => {
  it('o tema leva as partes; Ctrl+Z desfaz', () => {
    const editor = fakeEditor(...BOOK)
    const before = texts(editor)
    moveSection(editor, outline(editor.state.doc), 3, 1)
    expect(texts(editor)).toEqual(['Ideia solta', 'O final', 'A torre cai', '', 'Personagens', 'Luna', '---', 'O irmão dela'])
    undo(editor.state, editor.view.dispatch)
    expect(texts(editor)).toEqual(before)
  })

  it('em qualquer mudança possível, nenhum bloco se perde nem se repete', () => {
    const sections = outline(doc(...BOOK))
    sections.forEach((_, index) => {
      for (let place = 0; place <= sections.length; place++) {
        const target = dropPlace(sections, index, place)
        if (target === null) continue
        const editor = fakeEditor(...BOOK)
        const before = texts(editor)
        moveSection(editor, sections, index, target)
        expect(texts(editor)[0]).toBe('Ideia solta')
        expect(texts(editor)).not.toEqual(before)
        expect(texts(editor).toSorted()).toEqual(before.toSorted())
      }
    })
  })

  it('o começo não sai do lugar, e o tema só cai entre temas', () => {
    const sections = outline(doc(...BOOK))
    expect(dropPlace(sections, 0, 3)).toBeNull()
    expect(dropPlace(sections, 3, 2)).toBeNull() // no meio de Personagens: cairia onde já está
    expect(dropPlace(sections, 3, 0)).toBe(1)
    expect(dropPlace(sections, 1, 2)).toBeNull()
    expect(dropPlace(sections, 1, 4)).toBe(4)
  })

  it('para cima e para baixo, até as pontas', () => {
    const sections = outline(doc(...BOOK))
    expect([stepPlace(sections, 1, -1), stepPlace(sections, 1, 1)]).toEqual([null, 4])
    expect([stepPlace(sections, 3, -1), stepPlace(sections, 3, 1)]).toEqual([1, null])
    expect([stepPlace(sections, 2, -1), stepPlace(sections, 2, 1)]).toEqual([1, 4])
    expect([stepPlace(sections, 0, -1), stepPlace(sections, 0, 1)]).toEqual([null, null])
  })
})

describe('dar um título a uma parte', () => {
  it('a linha vira um tema vazio, com o cursor nele', () => {
    const editor = fakeEditor(...BOOK)
    nameSection(editor, outline(editor.state.doc)[2]!)
    expect(names(editor.state.doc)).toContain('topic: ')
    expect(editor.state.selection.$from.parent.type.name).toBe('topic')
    expect(texts(editor)).not.toContain('---')
  })
})

describe('ver só um tema', () => {
  function focused() {
    const editor = fakeEditor(...BOOK)
    showOnly(editor, outline(editor.state.doc)[1]!)
    return editor
  }

  it('escrever nele funciona, e o que se escreve no fim continua à vista', () => {
    const editor = focused()
    const { to } = topicsState(editor.state).focus!
    editor.view.dispatch(editor.state.tr.insertText('!', to - 1))
    editor.view.dispatch(editor.state.tr.split(to))
    const focus = topicsState(editor.state).focus!
    expect(focus.to).toBe(to + 3)
    expect(editor.state.doc.nodeAt(focus.to)?.textContent).toBe('O final')
  })

  it('nada muda o texto escondido: nem apagar tudo, nem juntar com o tema vizinho', () => {
    const editor = focused()
    const before = texts(editor)
    const { from, to } = topicsState(editor.state).focus!
    editor.view.dispatch(editor.state.tr.delete(0, editor.state.doc.content.size))
    editor.view.dispatch(editor.state.tr.delete(from - 1, from + 1))
    editor.view.dispatch(editor.state.tr.delete(to - 1, to + 1))
    expect(texts(editor)).toEqual(before)
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1)))
    expect(editor.state.selection.from).toBe(1)
  })
})

describe('procurar', () => {
  it('sem diferenciar maiúsculas nem acentos, em qualquer bloco', () => {
    const node = doc(t('Ação'), p('A acao começa. AÇÃO!'), line, p('nada'))
    expect(findMatches(node, 'ação').map(({ from, to }) => node.textBetween(from, to))).toEqual(['Ação', 'acao', 'AÇÃO'])
    expect(findMatches(node, '  ')).toEqual([])
  })

  it('só num pedaço do texto', () => {
    const node = doc(...BOOK)
    const topic = outline(node)[3]!
    expect(findMatches(node, 'a', topic.from, topic.to).every((match) => match.from >= topic.from)).toBe(true)
  })
})

describe('o tema fora do Brainstorm', () => {
  it('só o Brainstorm o conhece; no manuscrito, ele entra como parágrafo', () => {
    expect(fitsSchema(json(t('A')), BRAINSTORM_SCHEMA)).toBe(true)
    expect(fitsSchema(json(t('A')), MANUSCRIPT_SCHEMA)).toBe(false)
    expect(sliceForManuscript({ content: [t('A'), p('b')] }, []).content).toEqual([p('A'), p('b')])
  })
})
