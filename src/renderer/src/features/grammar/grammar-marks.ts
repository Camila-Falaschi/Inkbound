import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { Extension, type Editor } from '@tiptap/react'
import type { GrammarIssue } from '../../../../shared/grammar'
import './grammar-marks.css'

// Os erros achados pelo corretor no manuscrito (etapa G2): um sublinhado ondulado,
// terracota na ortografia e azul na gramática. É só desenho por cima (uma "decoração"
// do ProseMirror): o texto salvo não muda.
//
// O resultado de cada revisão fica guardado pelo texto do parágrafo (ver useGrammar).
// A cada mudança, os sublinhados são redesenhados a partir desse guardado: o parágrafo
// que acabou de mudar fica sem sublinhado até ser revisado de novo (o texto dele é outro).

/** O que os sublinhados precisam saber na hora de desenhar. */
export interface GrammarLookup {
  /** false = nada aparece (revisar enquanto escreve desligado, e sem "Revisar tudo"). */
  visible: boolean
  /** Os problemas de um parágrafo já revisado; undefined = ainda não revisado. */
  issuesOf(text: string): GrammarIssue[] | undefined
}

/** Um parágrafo do texto: onde o conteúdo dele começa no documento e o texto. */
export interface Paragraph {
  start: number
  text: string
}

/**
 * Os parágrafos do documento. A quebra de linha (Shift+Enter) vira "\n", uma letra só,
 * como no documento: assim a posição no texto, somada ao começo, é a posição no documento.
 */
export function paragraphsIn(doc: ProseMirrorNode): Paragraph[] {
  const paragraphs: Paragraph[] = []
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true
    paragraphs.push({ start: pos + 1, text: node.textBetween(0, node.content.size, '', '\n') })
    return false
  })
  return paragraphs
}

/** Um problema no texto, já na posição do documento. */
export interface GrammarRange {
  from: number
  to: number
  issue: GrammarIssue
}

/** Os problemas já conhecidos dos parágrafos do documento, na ordem do texto. */
export function grammarRangesIn(doc: ProseMirrorNode, issuesOf: GrammarLookup['issuesOf']): GrammarRange[] {
  const ranges: GrammarRange[] = []
  for (const paragraph of paragraphsIn(doc)) {
    for (const issue of issuesOf(paragraph.text) ?? []) {
      const from = paragraph.start + issue.offset
      ranges.push({ from, to: from + issue.length, issue })
    }
  }
  return ranges
}

const grammarKey = new PluginKey<DecorationSet>('grammarMarks')

export const GrammarMarks = Extension.create<{ lookup: () => GrammarLookup }>({
  name: 'grammarMarks',

  addOptions() {
    return { lookup: () => ({ visible: false, issuesOf: () => undefined }) }
  },

  addProseMirrorPlugins() {
    const lookup = () => this.options.lookup()
    return [
      new Plugin<DecorationSet>({
        key: grammarKey,
        state: {
          init: (_, state) => decorations(state.doc, lookup()),
          apply: (tr, old) => (tr.docChanged || tr.getMeta(grammarKey) ? decorations(tr.doc, lookup()) : old)
        },
        props: { decorations: (state) => grammarKey.getState(state) }
      })
    ]
  }
})

/** Os problemas desenhados agora (vazio quando não aparecem). */
export function visibleGrammarRanges(editor: Editor, lookup: GrammarLookup): GrammarRange[] {
  return lookup.visible ? grammarRangesIn(editor.state.doc, lookup.issuesOf) : []
}

/** Redesenha os sublinhados (chegou uma revisão, ou ligou/desligou). Não muda o texto. */
export function refreshGrammar(editor: Editor): void {
  if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(grammarKey, true))
}

function decorations(doc: ProseMirrorNode, lookup: GrammarLookup): DecorationSet {
  if (!lookup.visible) return DecorationSet.empty
  return DecorationSet.create(
    doc,
    grammarRangesIn(doc, lookup.issuesOf).map((range) =>
      Decoration.inline(range.from, range.to, {
        class: `ink-grammar ink-grammar-${range.issue.kind}`,
        'data-grammar': ''
      })
    )
  )
}

// ---------------------------------------------------------------------------
// Revisões em lote: vários parágrafos num pedido só
// ---------------------------------------------------------------------------

/** Parágrafos juntos num texto só, separados por uma linha em branco, e onde cada um começa. */
export interface Batch {
  text: string
  members: { text: string; start: number }[]
}

const SEPARATOR = '\n\n'

/**
 * Junta os parágrafos em lotes de até "max" letras. Um parágrafo maior que isso vai
 * sozinho, inteiro (o main recusa só se passar do máximo do corretor).
 */
export function batchParagraphs(texts: string[], max: number): Batch[] {
  const batches: Batch[] = []
  let current: Batch | null = null
  for (const text of texts) {
    const extra = current && current.members.length > 0 ? SEPARATOR.length : 0
    if (!current || (current.members.length > 0 && current.text.length + extra + text.length > max)) {
      current = { text: '', members: [] }
      batches.push(current)
    }
    if (current.members.length > 0) current.text += SEPARATOR
    current.members.push({ text, start: current.text.length })
    current.text += text
  }
  return batches
}

/**
 * Devolve os problemas de cada parágrafo do lote, com a posição contada dentro dele.
 * Um problema que atravessa dois parágrafos (raro) fica de fora.
 */
export function splitBatchIssues(batch: Batch, issues: GrammarIssue[]): Map<string, GrammarIssue[]> {
  const byText = new Map<string, GrammarIssue[]>(batch.members.map((member) => [member.text, []]))
  for (const issue of issues) {
    const member = batch.members.find(
      (item) => issue.offset >= item.start && issue.offset + issue.length <= item.start + item.text.length
    )
    if (member) byText.get(member.text)!.push({ ...issue, offset: issue.offset - member.start })
  }
  return byText
}
