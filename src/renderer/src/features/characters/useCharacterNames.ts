import type { Editor } from '@tiptap/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { nameMatcher } from '../../../../shared/names'
import { useStructure } from '../manuscript/StructureProvider'
import { CharacterNames, refreshNames, type NameHighlights } from './name-highlights'

// Os nomes dos personagens num editor do manuscrito (P3b), em duas partes:
// - useNameHighlights: a extensão do editor (criada uma vez, antes do editor) e o que
//   ela desenha agora — os nomes, só com o painel de personagens aberto;
// - useNameClicks: depois que o editor existe, redesenha quando muda o que destacar e
//   faz o clique num nome mostrar o personagem no painel.

export function useNameHighlights() {
  const { charactersOpen, characterNames, panelCharacterId } = useStructure()
  const matcher = useMemo(
    () => (charactersOpen ? nameMatcher(characterNames) : null),
    [charactersOpen, characterNames]
  )
  // O que a extensão lê na hora de desenhar (sempre o mais novo).
  const latest = useRef<NameHighlights>({ matcher, selectedId: panelCharacterId })
  latest.current = { matcher, selectedId: panelCharacterId }
  const [extension] = useState(() => CharacterNames.configure({ lookup: () => latest.current }))
  return { extension, matcher, selectedId: panelCharacterId }
}

export function useNameClicks(editor: Editor, highlights: ReturnType<typeof useNameHighlights>) {
  const { showCharacter } = useStructure()
  const show = useRef(showCharacter)
  show.current = showCharacter
  const { matcher, selectedId } = highlights

  useEffect(() => refreshNames(editor), [editor, matcher, selectedId])

  // Clicar num nome (sem estar selecionando texto) mostra o personagem no painel.
  useEffect(() => {
    const dom = editor.view.dom
    function onClick(event: MouseEvent) {
      if (!editor.state.selection.empty) return
      const target = event.target instanceof HTMLElement ? event.target.closest('[data-character]') : null
      const id = target?.getAttribute('data-character')
      if (id) show.current(id)
    }
    dom.addEventListener('click', onClick)
    return () => dom.removeEventListener('click', onClick)
  }, [editor])
}
