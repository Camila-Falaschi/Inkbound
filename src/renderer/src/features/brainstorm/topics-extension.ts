import { closeHistory, isHistoryTransaction } from '@tiptap/pm/history'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { Extension, mergeAttributes, Node, type Editor } from '@tiptap/react'
import { TOPIC } from '../../../../shared/rich-text'
import { findMatches, outline, placePosition, type Match, type Section } from './topics'
import './topics.css'

// Os temas no editor do Brainstorm (ajuste 39): o bloco do título, "Ver só este tema" e a
// busca. Só os editores do Brainstorm conhecem o título; levado para o manuscrito, ele vira
// um parágrafo comum (ver sliceForManuscript em selection.ts).

/** O título de um tema. */
export const Topic = Node.create({
  name: TOPIC,
  group: 'block',
  content: 'inline*',
  defining: true,

  // Títulos colados do Word ou do Google Docs também viram temas.
  parseHTML() {
    return [{ tag: 'h1' }, { tag: 'h2' }, { tag: 'h3' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['h2', mergeAttributes({ class: 'ink-topic' }, HTMLAttributes), 0]
  },

  addKeyboardShortcuts() {
    return {
      'Mod-t': () => toggleTopic(this.editor),
      // No começo do título, o Backspace o desfaz (o texto fica), em vez de juntá-lo ao parágrafo de cima.
      Backspace: () => {
        const { selection } = this.editor.state
        const { $from } = selection
        if (!selection.empty || $from.parentOffset > 0 || $from.parent.type.name !== TOPIC) return false
        return topicsState(this.editor.state).focus ? true : this.editor.commands.setNode('paragraph')
      }
    }
  }
})

/** O parágrafo do cursor vira título de um tema, ou volta a ser um parágrafo. */
export function toggleTopic(editor: Editor): boolean {
  return editor.chain().focus().toggleNode(TOPIC, 'paragraph').run()
}

export interface TopicsState {
  /** "Ver só este tema": o pedaço do texto à vista (null = tudo). */
  focus: { from: number; to: number } | null
  query: string
  matches: Match[]
  /** O resultado atual da busca, em matches. */
  current: number
  decorations: DecorationSet
}

type TopicsAction =
  | { type: 'focus'; focus: TopicsState['focus'] }
  | { type: 'search'; query: string; near: number }
  | { type: 'goTo'; current: number }

const topicsKey = new PluginKey<TopicsState>('topics')
const EMPTY: TopicsState = { focus: null, query: '', matches: [], current: 0, decorations: DecorationSet.empty }

export function topicsState(state: EditorState): TopicsState {
  return topicsKey.getState(state) ?? EMPTY
}

export const Topics = Extension.create({
  name: 'topics',

  addKeyboardShortcuts() {
    return {
      // Vendo só um tema, "selecionar tudo" é o tema, e não o que está escondido.
      'Mod-a': () => {
        const { state, view } = this.editor
        const { focus } = topicsState(state)
        if (!focus) return false
        const selection = TextSelection.between(state.doc.resolve(focus.from), state.doc.resolve(focus.to))
        view.dispatch(state.tr.setSelection(selection))
        return true
      }
    }
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<TopicsState>({
        key: topicsKey,
        state: { init: (_, state) => withDecorations(EMPTY, state.doc), apply: nextState },
        // Vendo só um tema, nenhuma tecla muda o texto escondido (ex.: Delete no fim do tema
        // puxaria o de baixo). Ctrl+Z e Ctrl+Y continuam valendo para tudo.
        filterTransaction: (tr, state) => {
          const { focus } = topicsState(state)
          if (!focus || !tr.docChanged || tr.getMeta(topicsKey) || isHistoryTransaction(tr)) return true
          return changesStayInside(tr, focus)
        },
        props: { decorations: (state) => topicsState(state).decorations }
      })
    ]
  }
})

function changesStayInside(tr: Transaction, range: { from: number; to: number }): boolean {
  let { from, to } = range
  return tr.mapping.maps.every((map) => {
    let inside = true
    map.forEach((start, end) => {
      if (start < from || end > to) inside = false
    })
    from = map.map(from, -1)
    to = map.map(to, 1)
    return inside
  })
}

function nextState(tr: Transaction, old: TopicsState): TopicsState {
  const action = tr.getMeta(topicsKey) as TopicsAction | undefined
  if (!tr.docChanged && !action) return old
  let { focus, query, matches, current } = old

  if (focus && tr.docChanged) {
    focus = { from: tr.mapping.map(focus.from, -1), to: tr.mapping.map(focus.to, 1) }
    if (focus.from >= focus.to) focus = null
  }
  if (action?.type === 'focus') focus = action.focus
  if (action?.type === 'search') query = action.query
  if (action?.type !== 'goTo') matches = findMatches(tr.doc, query, focus?.from, focus?.to)
  if (action?.type === 'goTo') current = action.current
  else if (action?.type === 'search') {
    // Começa pelo primeiro resultado daqui para baixo; se não houver, pelo primeiro de todos.
    current = Math.max(0, matches.findIndex((match) => match.from >= action.near))
  }
  current = Math.min(current, Math.max(0, matches.length - 1))
  return withDecorations({ ...old, focus, query, matches, current }, tr.doc)
}

function withDecorations(state: TopicsState, doc: ProseMirrorNode): TopicsState {
  const { focus, matches, current } = state
  const decorations: Decoration[] = []
  doc.forEach((block, pos) => {
    const classes = [
      focus && (pos < focus.from || pos >= focus.to) ? 'ink-topic-hidden' : '',
      block.type.name === TOPIC && block.content.size === 0 ? 'ink-topic-empty' : ''
    ].filter(Boolean)
    if (classes.length > 0) decorations.push(Decoration.node(pos, pos + block.nodeSize, { class: classes.join(' ') }))
  })
  matches.forEach((match, index) => {
    const name = index === current ? 'ink-found ink-found-current' : 'ink-found'
    decorations.push(Decoration.inline(match.from, match.to, { class: name }))
  })
  return { ...state, decorations: DecorationSet.create(doc, decorations) }
}

// --- O que o índice pede ao editor ------------------------------------------------------

function act(editor: Editor, action: TopicsAction, change?: (tr: Transaction) => void): void {
  if (editor.isDestroyed) return
  const tr = editor.state.tr.setMeta(topicsKey, action)
  change?.(tr)
  editor.view.dispatch(tr)
}

/** Vai até um tema ou parte: ele sobe para o alto da folha e, se dá para escrever, o cursor vai junto. */
export function goToSection(editor: Editor, section: Section): void {
  const { focus } = topicsState(editor.state)
  if (focus && (section.from < focus.from || section.from >= focus.to)) act(editor, { type: 'focus', focus: null })
  placeCursor(editor, section.from)
  scrollToBlock(editor, section.from)
}

/** Mostra só um tema ou parte. */
export function showOnly(editor: Editor, section: Section): void {
  act(editor, { type: 'focus', focus: { from: section.from, to: section.to } })
  placeCursor(editor, section.from)
  scrollToBlock(editor, section.from)
}

/** Volta a mostrar tudo, sem sair do lugar. */
export function showAll(editor: Editor): void {
  const { focus } = topicsState(editor.state)
  if (!focus) return
  act(editor, { type: 'focus', focus: null })
  scrollToBlock(editor, focus.from)
}

/** Leva um tema (com tudo o que é dele) ou uma parte para outro lugar do índice. Ctrl+Z desfaz. */
export function moveSection(editor: Editor, sections: Section[], index: number, place: number): void {
  const section = sections[index]
  if (!section) return
  const at = placePosition(sections, place)
  const content = editor.state.doc.slice(section.from, section.to).content
  let start = at
  act(editor, { type: 'focus', focus: null }, (tr) => {
    tr.delete(section.from, section.to)
    start = tr.mapping.map(at)
    tr.insert(start, content)
    closeHistory(tr)
  })
  placeCursor(editor, start)
  scrollToBlock(editor, start)
}

/** Uma parte ganha um título: a linha que a separava vira um tema vazio, com o cursor nele. */
export function nameSection(editor: Editor, section: Section): void {
  const topic = editor.schema.nodes[TOPIC]
  if (!topic) return
  act(editor, { type: 'focus', focus: null }, (tr) => {
    if (section.kind === 'part') tr.replaceWith(section.from, section.from + 1, topic.create())
    else tr.insert(section.from, topic.create())
    closeHistory(tr)
  })
  placeCursor(editor, section.from)
  scrollToBlock(editor, section.from)
}

export function search(editor: Editor, query: string): void {
  const { matches, current } = topicsState(editor.state)
  act(editor, { type: 'search', query, near: matches[current]?.from ?? 0 })
  scrollToMatch(editor)
}

export function stepMatch(editor: Editor, step: -1 | 1): void {
  const { matches, current } = topicsState(editor.state)
  if (matches.length === 0) return
  act(editor, { type: 'goTo', current: (current + step + matches.length) % matches.length })
  scrollToMatch(editor)
}

/** Fecha a busca; na página, o cursor fica no resultado em que ela parou. */
export function endSearch(editor: Editor): void {
  const { matches, current } = topicsState(editor.state)
  const match = matches[current]
  act(editor, { type: 'search', query: '', near: 0 })
  if (!match || !editor.isEditable) return
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, match.from, match.to)))
  editor.view.focus()
}

function placeCursor(editor: Editor, pos: number): void {
  if (!editor.isEditable) return
  const { doc, tr } = editor.state
  // Num título, dentro dele; numa parte, depois da linha (o "near" acha o primeiro texto dali para baixo).
  const inside = doc.nodeAt(pos)?.isTextblock ? pos + 1 : Math.min(pos + 1, doc.content.size)
  editor.view.dispatch(tr.setSelection(TextSelection.near(doc.resolve(inside))))
  editor.view.focus()
}

function scrollToBlock(editor: Editor, pos: number): void {
  const element = editor.view.nodeDOM(pos)
  if (element instanceof HTMLElement) element.scrollIntoView({ block: 'start' })
}

function scrollToMatch(editor: Editor): void {
  editor.view.dom.querySelector('.ink-found-current')?.scrollIntoView({ block: 'center' })
}

/** O índice do texto atual (para useEditorState). */
export function outlineOf(editor: Editor): Section[] {
  return outline(editor.state.doc)
}
