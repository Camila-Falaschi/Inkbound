import type { AnyExtension, Editor } from '@tiptap/react'
import { useEffect, useRef, useState } from 'react'
import type { StructureNode } from '../../../../shared/manuscript'
import { Menu } from '../../components/Menu'
import { useStructure } from '../manuscript/StructureProvider'
import { reusedBadgeText, type ReusedRun } from './reused'
import { BADGE_CLASS, brainstormExtensions, refreshBadges, reusedRunsIn, unmarkReused } from './reused-mark'

// A marca "usado no Cap. N" nos editores do Brainstorm (a página e o painel ao
// lado do manuscrito): as extensões ligadas à estrutura do livro, as etiquetas
// acompanhando a estrutura e o menu "Tirar a marca" ao clicar numa etiqueta.

/**
 * As extensões de um editor do Brainstorm, com a etiqueta calculada a partir da
 * estrutura atual do livro. Criadas uma vez por editor (o editor não aceita trocar).
 */
export function useBrainstormExtensions(): AnyExtension[] {
  const { state } = useStructure()
  // A estrutura mais nova, para a etiqueta ler na hora de ser desenhada.
  const nodes = useRef<StructureNode[] | null>(null)
  nodes.current = state.status === 'ok' ? state.nodes : null
  const [extensions] = useState(() =>
    brainstormExtensions((sceneId) => (nodes.current ? reusedBadgeText(nodes.current, sceneId) : null))
  )
  return extensions
}

/** Redesenha as etiquetas quando a estrutura muda (capítulos reordenados, um capítulo na lixeira...). */
export function useBadgesFollowStructure(editor: Editor): void {
  const { state } = useStructure()
  useEffect(() => refreshBadges(editor), [editor, state])
}

/**
 * Clicar numa etiqueta abre um menu com "Tirar a marca". Tirar a marca muda o
 * texto do Brainstorm (só a marca; as palavras ficam): na página, o salvamento
 * automático grava; no painel, quem usa grava (ver BrainstormPanel).
 */
export function ReusedBadgeMenu({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState<{ run: ReusedRun; at: { x: number; y: number } } | null>(null)

  useEffect(() => {
    const dom = editor.view.dom
    function onClick(event: MouseEvent) {
      const badge = event.target instanceof HTMLElement ? event.target.closest(`.${BADGE_CLASS}`) : null
      if (!(badge instanceof HTMLElement)) return
      event.preventDefault()
      // A etiqueta fica no fim do trecho: o trecho dela é o que termina mais perto dali.
      const pos = editor.view.posAtDOM(badge, 0)
      const runs = reusedRunsIn(editor.state.doc)
      const run = runs.reduce<ReusedRun | null>(
        (best, candidate) => (!best || Math.abs(candidate.to - pos) < Math.abs(best.to - pos) ? candidate : best),
        null
      )
      if (!run) return
      const rect = badge.getBoundingClientRect()
      setOpen({ run, at: { x: rect.left, y: rect.bottom + 6 } })
    }
    dom.addEventListener('click', onClick)
    return () => dom.removeEventListener('click', onClick)
  }, [editor])

  if (!open) return null
  const { run } = open
  return (
    <Menu
      label="Marca do trecho"
      at={open.at}
      items={[{ label: 'Tirar a marca', onSelect: () => unmarkReused(editor, run.from, run.to, run.sceneId) }]}
      onClose={() => setOpen(null)}
    />
  )
}
