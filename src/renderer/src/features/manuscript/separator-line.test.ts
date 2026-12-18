import { history, undo } from '@tiptap/pm/history'
import { EditorState, TextSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { doubleHyphenStart, EM_DASH } from '../../lib/em-dash'
import { BRAINSTORM_SCHEMA } from '../brainstorm/reused-mark'
import { fitsSchema, MANUSCRIPT_SCHEMA } from './extensions'
import { makesSeparatorLine, typeSeparatorLine } from './separator-line'

describe('a conta dos cinco hífens', () => {
  it('cinco hífens sozinhos viram a linha, do jeito que chegam (o "--" já virou "—")', () => {
    expect(makesSeparatorLine(`${EM_DASH}${EM_DASH}`, '-', '')).toBe(true)
    expect(makesSeparatorLine('----', '-', '')).toBe(true)
  })

  it('menos ou mais de cinco não viram', () => {
    expect(makesSeparatorLine(`${EM_DASH}-`, '-', '')).toBe(false) // 4
    expect(makesSeparatorLine(`${EM_DASH}${EM_DASH}${EM_DASH}`, '-', '')).toBe(false) // 7
  })

  it('com texto antes ou depois, continuam travessões', () => {
    expect(makesSeparatorLine(`Era ${EM_DASH}${EM_DASH}`, '-', '')).toBe(false)
    expect(makesSeparatorLine(`${EM_DASH}${EM_DASH}`, '-', ' fim')).toBe(false)
    expect(makesSeparatorLine(`${EM_DASH}${EM_DASH}-`, 'a', '')).toBe(false)
  })
})

// Um editor de mentira: o estado do editor e o "dispatch" que aplica as mudanças.
function editorWith(doc: RichTextDoc, cursor: number) {
  let state = EditorState.create({ doc: MANUSCRIPT_SCHEMA.nodeFromJSON(doc), plugins: [history()] })
  state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, cursor)))
  const view = {
    composing: false,
    get state() {
      return state
    },
    dispatch(tr: Parameters<EditorState['apply']>[0]) {
      state = state.apply(tr)
    }
  }
  // Digita uma tecla como o editor faz: primeiro a linha, depois o travessão, senão a letra.
  function type(char: string) {
    const { from, to } = state.selection
    if (typeSeparatorLine(view, from, to, char)) return
    const $from = state.doc.resolve(from)
    const before = $from.parent.textBetween(Math.max(0, $from.parentOffset - 1), $from.parentOffset)
    if (doubleHyphenStart(before, char) !== null) {
      view.dispatch(state.tr.insertText(EM_DASH, from - 1, to))
      return
    }
    view.dispatch(state.tr.insertText(char, from, to))
  }
  return { view, type, json: () => state.doc.toJSON() as RichTextDoc, selection: () => state.selection }
}

const p = (text?: string) => (text ? { type: 'paragraph', content: [{ type: 'text', text }] } : { type: 'paragraph' })
const line = { type: 'horizontalRule' }

describe('digitar os cinco hífens', () => {
  it('o parágrafo vira a linha e o cursor desce para um parágrafo novo', () => {
    const editor = editorWith({ type: 'doc', content: [p('Uma ideia.'), p()] }, 13)
    for (const char of '-----') editor.type(char)
    expect(editor.json().content).toEqual([p('Uma ideia.'), line, p()])
    // O cursor fica dentro do parágrafo novo, depois da linha.
    expect(editor.selection().$from.parent.type.name).toBe('paragraph')
    expect(editor.selection().from).toBe(12 + 1 + 1)
  })

  it('com um parágrafo vazio logo abaixo, usa ele (não cria outro)', () => {
    const editor = editorWith({ type: 'doc', content: [p(), p(), p('Depois.')] }, 1)
    for (const char of '-----') editor.type(char)
    expect(editor.json().content).toEqual([line, p(), p('Depois.')])
  })

  it('com texto logo abaixo, cria o parágrafo vazio entre a linha e o texto', () => {
    const editor = editorWith({ type: 'doc', content: [p(), p('Depois.')] }, 1)
    for (const char of '-----') editor.type(char)
    expect(editor.json().content).toEqual([line, p(), p('Depois.')])
  })

  it('no meio de uma frase, os hífens continuam travessões', () => {
    const editor = editorWith({ type: 'doc', content: [p('Ela')] }, 4)
    for (const char of ' -----') editor.type(char)
    expect(editor.json().content).toEqual([p(`Ela ${EM_DASH}${EM_DASH}-`)])
  })

  it('Ctrl+Z logo depois devolve os hífens', () => {
    const editor = editorWith({ type: 'doc', content: [p()] }, 1)
    for (const char of '-----') editor.type(char)
    undo(editor.view.state, editor.view.dispatch)
    expect(editor.json().content).toEqual([p(`${EM_DASH}${EM_DASH}-`)])
  })
})

describe('a linha nos textos gravados', () => {
  it('um texto com a linha abre no manuscrito e no Brainstorm', () => {
    const doc: RichTextDoc = { type: 'doc', content: [p('Antes.'), line, p('Depois.')] }
    expect(fitsSchema(doc, MANUSCRIPT_SCHEMA)).toBe(true)
    expect(fitsSchema(doc, BRAINSTORM_SCHEMA)).toBe(true)
  })
})
