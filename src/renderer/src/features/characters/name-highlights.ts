import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { Extension, type Editor } from '@tiptap/react'
import type { NameMatcher } from '../../../../shared/names'
import './name-highlights.css'

// Os nomes dos personagens no manuscrito (etapa P3b): com o painel de personagens
// aberto, cada nome (ou apelido) achado no texto ganha um sublinhado leve; o do
// personagem que está no painel fica destacado, como no design (Main.dc.html). Clicar
// num nome mostra o personagem no painel (ver useCharacterNames).
// É só desenho por cima (uma "decoração" do ProseMirror): o texto não muda.

/** O que o destaque precisa saber na hora de desenhar. matcher null = nada a destacar. */
export interface NameHighlights {
  matcher: NameMatcher | null
  /** O personagem que está no painel (destacado mais forte). */
  selectedId: string | null
}

const namesKey = new PluginKey<DecorationSet>('characterNames')

export const CharacterNames = Extension.create<{ lookup: () => NameHighlights }>({
  name: 'characterNames',

  addOptions() {
    return { lookup: () => ({ matcher: null, selectedId: null }) }
  },

  addProseMirrorPlugins() {
    const lookup = () => this.options.lookup()
    return [
      new Plugin<DecorationSet>({
        key: namesKey,
        state: {
          init: (_, state) => decorations(state.doc, lookup()),
          apply: (tr, old) => (tr.docChanged || tr.getMeta(namesKey) ? decorations(tr.doc, lookup()) : old)
        },
        props: { decorations: (state) => namesKey.getState(state) }
      })
    ]
  }
})

/** Um nome achado no texto: onde está e de quem é. */
export interface NameRange {
  from: number
  to: number
  id: string
}

/**
 * Os nomes achados num documento, parágrafo por parágrafo. O texto do parágrafo é
 * montado com uma letra para cada quebra de linha, assim a posição no texto vira a
 * posição no documento somando o começo do parágrafo.
 */
export function nameRangesIn(doc: ProseMirrorNode, matcher: NameMatcher): NameRange[] {
  const ranges: NameRange[] = []
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true
    const text = node.textBetween(0, node.content.size, '', '\n')
    for (const found of text.matchAll(matcher.pattern)) {
      const id = matcher.idOf(found[0])
      if (!id) continue
      const from = pos + 1 + found.index
      ranges.push({ from, to: from + found[0].length, id })
    }
    return false
  })
  return ranges
}

/** Redesenha os nomes (ex.: o painel abriu ou mostra outro personagem). Não muda o texto. */
export function refreshNames(editor: Editor): void {
  if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(namesKey, true))
}

function decorations(doc: ProseMirrorNode, { matcher, selectedId }: NameHighlights): DecorationSet {
  if (!matcher) return DecorationSet.empty
  return DecorationSet.create(
    doc,
    nameRangesIn(doc, matcher).map((range) =>
      Decoration.inline(range.from, range.to, {
        class: range.id === selectedId ? 'ink-name ink-name-selected' : 'ink-name',
        'data-character': range.id
      })
    )
  )
}
