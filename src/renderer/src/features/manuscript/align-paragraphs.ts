import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { Extension, type Editor } from '@tiptap/react'

// "Alinhar parágrafos" no lado a lado (D4; Bilingual.dc.html): o parágrafo 3 de um
// idioma começa na mesma altura do parágrafo 3 do outro. Quem fica mais alto ganha um
// espaço em cima (padding-top), desenhado como "decoração": não entra no texto salvo.

/**
 * O espaço em cima de cada parágrafo, para cada coluna, dado onde cada parágrafo
 * começaria SEM espaço nenhum (as alturas "naturais", em px). De cima para baixo: quem
 * está mais alto desce até o outro, e tudo abaixo dele desce junto.
 */
export function alignmentPads(topsA: number[], topsB: number[]): { padA: number[]; padB: number[] } {
  const padA = topsA.map(() => 0)
  const padB = topsB.map(() => 0)
  let shiftA = 0
  let shiftB = 0
  for (let i = 0; i < Math.min(topsA.length, topsB.length); i++) {
    const a = topsA[i]! + shiftA
    const b = topsB[i]! + shiftB
    const diff = Math.round(Math.abs(a - b))
    if (diff < 1) continue
    if (a < b) {
      padA[i] = diff
      shiftA += diff
    } else {
      padB[i] = diff
      shiftB += diff
    }
  }
  return { padA, padB }
}

/**
 * Onde cada parágrafo começaria sem espaço nenhum: a posição medida menos os espaços já
 * postos nos parágrafos de cima (o espaço de um parágrafo fica dentro dele e não muda
 * onde ele mesmo começa).
 */
export function naturalTops(measured: number[], pads: number[]): number[] {
  let above = 0
  return measured.map((top, index) => {
    const natural = top - above
    above += pads[index] ?? 0
    return natural
  })
}

const alignKey = new PluginKey<number[]>('alignParagraphs')

/** A extensão: guarda o espaço de cada parágrafo e desenha como padding-top. */
export const AlignSpacing = Extension.create({
  name: 'alignSpacing',
  addProseMirrorPlugins() {
    return [
      new Plugin<number[]>({
        key: alignKey,
        state: {
          init: () => [],
          apply: (tr, old) => (tr.getMeta(alignKey) as number[] | undefined) ?? old
        },
        props: {
          decorations: (state) => decorationsFor(state.doc, alignKey.getState(state) ?? [])
        }
      })
    ]
  }
})

function decorationsFor(doc: ProseMirrorNode, pads: number[]): DecorationSet {
  const decorations: Decoration[] = []
  doc.forEach((node, offset, index) => {
    const pad = pads[index] ?? 0
    if (pad > 0) decorations.push(Decoration.node(offset, offset + node.nodeSize, { style: `padding-top: ${pad}px` }))
  })
  return DecorationSet.create(doc, decorations)
}

/** Os espaços que o editor está mostrando agora. */
export function currentPads(editor: Editor): number[] {
  return alignKey.getState(editor.state) ?? []
}

/** Troca os espaços (não muda o texto nem o "desfazer"). */
export function setPads(editor: Editor, pads: number[]): void {
  if (editor.isDestroyed) return
  const now = currentPads(editor)
  if (pads.length === now.length && pads.every((pad, i) => pad === now[i])) return
  editor.view.dispatch(editor.state.tr.setMeta(alignKey, pads).setMeta('addToHistory', false))
}
