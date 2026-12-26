import type { Node as ProseMirrorNode, Schema } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { getSchema, Mark, mergeAttributes, type AnyExtension, type Editor } from '@tiptap/react'
import { EXTENSIONS } from '../manuscript/extensions'
import { reusedRuns, type MarkedPiece, type ReusedRun } from './reused'
import { Topic, Topics } from './topics-extension'
import './reused-mark.css'

// A marca "usado no Cap. N" do Brainstorm (design: EarlierVersion.dc.html).
//
// Ela fica DENTRO do texto, como o negrito: no JSON do editor, cada pedaço do
// trecho trazido leva { type: 'reused', attrs: { sceneId } }. Por isso acompanha
// o trecho quando o texto em volta muda, e não precisa de tabela no banco.
// Só os editores do Brainstorm conhecem esta marca: o manuscrito nunca a recebe
// (nem colando), e a cópia em Markdown do backup a ignora.
//
// A etiqueta "usado no Cap. 2" não faz parte do texto: é desenhada por cima
// (uma "decoração" do ProseMirror), no fim de cada trecho. Não conta palavras e
// não vai junto ao copiar.

export const REUSED_MARK = 'reused'

/** Classe da etiqueta, para quem precisa reconhecer um clique nela. */
export const BADGE_CLASS = 'ink-reused-badge'

interface ReusedOptions {
  /** O texto da etiqueta de um trecho, ou null para não mostrar (ex.: estrutura ainda carregando). */
  badgeText(sceneId: string): string | null
}

const badgesKey = new PluginKey<DecorationSet>('reusedBadges')

const ReusedMark = Mark.create<ReusedOptions>({
  name: REUSED_MARK,
  // Escrever logo na borda do trecho não aumenta o trecho marcado.
  inclusive: false,

  addOptions() {
    return { badgeText: () => null }
  },

  addAttributes() {
    return {
      sceneId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-reused-scene'),
        renderHTML: (attributes) => ({ 'data-reused-scene': attributes['sceneId'] as string })
      }
    }
  },

  // Colar um trecho marcado dentro do próprio Brainstorm mantém a marca.
  parseHTML() {
    return [{ tag: 'span[data-reused-scene]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes({ class: 'ink-reused' }, HTMLAttributes), 0]
  },

  // As etiquetas: refeitas quando o texto muda ou quando alguém pede (refreshBadges).
  addProseMirrorPlugins() {
    const badgeText = (sceneId: string) => this.options.badgeText(sceneId)
    return [
      new Plugin<DecorationSet>({
        key: badgesKey,
        state: {
          init: (_, state) => badgeDecorations(state.doc, badgeText),
          apply: (tr, old) => (tr.docChanged || tr.getMeta(badgesKey) ? badgeDecorations(tr.doc, badgeText) : old)
        },
        props: {
          decorations: (state) => badgesKey.getState(state)
        }
      })
    ]
  }
})

/**
 * As extensões de um editor do Brainstorm: as do manuscrito mais esta marca e os temas.
 * Todo editor que abre o Brainstorm precisa delas (senão o TipTap abriria uma
 * página vazia, ver fitsSchema em manuscript/extensions.ts).
 */
export function brainstormExtensions(badgeText: (sceneId: string) => string | null): AnyExtension[] {
  return [...EXTENSIONS, Topic, Topics, ReusedMark.configure({ badgeText })]
}

/** As regras do texto do Brainstorm, para conferir um texto antes de abrir o editor. */
export const BRAINSTORM_SCHEMA: Schema = getSchema(brainstormExtensions(() => null))

/** Os trechos marcados de um documento, na ordem. */
export function reusedRunsIn(doc: ProseMirrorNode): ReusedRun[] {
  const pieces: MarkedPiece[] = []
  doc.descendants((node, pos) => {
    if (!node.isText) return
    const mark = node.marks.find((candidate) => candidate.type.name === REUSED_MARK)
    pieces.push({ from: pos, to: pos + node.nodeSize, sceneId: mark ? (mark.attrs['sceneId'] as string) : null })
  })
  return reusedRuns(pieces)
}

/** Marca um trecho como trazido para a cena. Um trecho já marcado passa a valer para esta (vale a última vez). */
export function markReused(editor: Editor, from: number, to: number, sceneId: string): void {
  const type = editor.schema.marks[REUSED_MARK]
  if (!type) return
  editor.view.dispatch(editor.state.tr.addMark(from, to, type.create({ sceneId })))
}

/** Tira a marca de um trecho (só a marca dessa cena; o texto fica). */
export function unmarkReused(editor: Editor, from: number, to: number, sceneId: string): void {
  const type = editor.schema.marks[REUSED_MARK]
  if (!type || editor.isDestroyed) return
  editor.view.dispatch(editor.state.tr.removeMark(from, to, type.create({ sceneId })))
}

/** Redesenha as etiquetas (ex.: os capítulos mudaram de ordem). Não muda o texto. */
export function refreshBadges(editor: Editor): void {
  if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(badgesKey, true))
}

function badgeDecorations(doc: ProseMirrorNode, badgeText: (sceneId: string) => string | null): DecorationSet {
  const decorations = reusedRunsIn(doc).flatMap((run) => {
    const text = badgeText(run.sceneId)
    if (!text) return []
    // side -1: a etiqueta fica grudada no trecho; o que se escreve logo depois vem depois dela.
    // marks []: sem isso, ela herdaria a marca do texto ao lado (e o destaque passaria por baixo dela).
    return [
      Decoration.widget(run.to, () => badge(text), {
        side: -1,
        marks: [],
        ignoreSelection: true,
        key: `${run.sceneId}:${text}`
      })
    ]
  })
  return DecorationSet.create(doc, decorations)
}

function badge(text: string): HTMLElement {
  const element = document.createElement('span')
  element.className = BADGE_CLASS
  element.contentEditable = 'false'
  element.textContent = text
  element.title = 'Clique para tirar a marca'
  return element
}
