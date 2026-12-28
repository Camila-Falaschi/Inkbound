import type { Editor } from '@tiptap/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { AddFragmentResult, TrashFragmentResult } from '../../../../shared/library-data'
import { ArrowLeftIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { defaultLabel, findPath } from '../../lib/structure'
import { useLibraryData } from '../library/LibraryDataProvider'
import { insertIntoOpenText, type UndoInsert } from '../manuscript/open-text'
import { useStructure } from '../manuscript/StructureProvider'
import { markReused, unmarkReused } from './reused-mark'
import { fragmentTextFrom, type SliceJSON } from './selection'
import styles from './SelectionActions.module.css'

// A barra escura embaixo de um trecho selecionado no painel do Brainstorm (design:
// EarlierVersion.dc.html): "Trazer para o manuscrito", "Copiar" e "Guardar no
// Commonplace". Some ao clicar fora, com Esc ou depois de usar um dos botões.
// "Trazer" também marca o trecho como "usado no Cap. N" (ver reused-mark.ts).

/** Trecho selecionado, em posições do documento do ProseMirror. */
interface Range {
  from: number
  to: number
}

// Espaço entre a barra e o fim do trecho, e entre a barra e as bordas do painel.
const GAP = 8

interface SelectionActionsProps {
  editor: Editor
  /** A área com rolagem onde fica o texto (com position: relative): a barra é posicionada dentro dela. */
  area: React.RefObject<HTMLElement | null>
}

export function SelectionActions({ editor, area }: SelectionActionsProps) {
  const range = useSelectedRange(editor)
  const toolbar = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null)
  const showToast = useToast()
  const libraryData = useLibraryData()
  const structure = useStructure()

  // Põe a barra logo embaixo do fim do trecho, alinhada com o começo dele, sem
  // passar das bordas do painel. Roda antes de a tela ser pintada (sem piscar).
  useLayoutEffect(() => {
    const box = area.current
    const bar = toolbar.current
    if (!range || !box || !bar) {
      setPlace(null)
      return
    }
    const areaRect = box.getBoundingClientRect()
    const start = editor.view.coordsAtPos(range.from)
    const end = editor.view.coordsAtPos(range.to)
    const left = start.left - areaRect.left
    const maxLeft = box.clientWidth - bar.offsetWidth - GAP
    setPlace({
      // Dentro da área com rolagem, a posição conta a partir do começo do texto (por isso o scrollTop).
      top: end.bottom - areaRect.top + box.scrollTop + GAP,
      left: Math.max(GAP, Math.min(left, maxLeft))
    })
  }, [editor, range, area])

  // Esc tira a seleção (e, com ela, a barra).
  useEffect(() => {
    if (!range) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') window.getSelection()?.removeAllRanges()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [range])

  if (!range) return null

  function clearSelection() {
    window.getSelection()?.removeAllRanges()
  }

  function bring(range: Range) {
    const { state, currentSceneId: sceneId } = structure
    const piece = editor.state.doc.slice(range.from, range.to).toJSON() as SliceJSON
    // O editor do manuscrito recebe o cursor, e a seleção daqui some sozinha.
    const undoText = insertIntoOpenText(piece)
    if (!undoText) {
      showToast('Abra um capítulo do manuscrito para trazer o trecho.', { tone: 'error' })
      return
    }
    // A marca "usado no Cap. N" no trecho (o painel grava o Brainstorm sozinho).
    if (sceneId) markReused(editor, range.from, range.to, sceneId)
    const path = state.status === 'ok' && sceneId ? findPath(state.nodes, sceneId) : null
    const chapter = path?.find((node) => node.kind === 'chapter')
    showToast(chapter ? `Trazido para o ${defaultLabel(chapter)}.` : 'Trazido para o manuscrito.', {
      action: { label: 'Desfazer', onClick: () => undoBring(range, sceneId, undoText) }
    })
  }

  // Desfazer o "Trazer": tira o trecho do manuscrito (se ele não mudou depois) e a marca do Brainstorm.
  // As posições do trecho continuam valendo: no painel, o texto em si nunca muda.
  function undoBring(range: Range, sceneId: string | null, undoText: UndoInsert) {
    const textUndone = undoText()
    const panelOpen = !editor.isDestroyed
    if (panelOpen && sceneId) unmarkReused(editor, range.from, range.to, sceneId)
    if (textUndone && panelOpen) showToast('Desfeito: o trecho saiu do manuscrito.')
    else if (panelOpen) showToast('A marca saiu do Brainstorm. O texto ficou no manuscrito, porque ele mudou depois.')
    else if (textUndone) showToast('O trecho saiu do manuscrito. Para tirar a marca, clique nela no Brainstorm.')
    else showToast('Nada foi desfeito: o manuscrito mudou e o Brainstorm ao lado foi fechado.', { tone: 'error' })
  }

  function copy() {
    // Copia a seleção como o Ctrl+C (com a formatação). Os botões não tiram a
    // seleção do lugar: o clique neles não muda o foco (ver onMouseDown abaixo).
    const copied = document.execCommand('copy')
    clearSelection()
    if (copied) showToast('Copiado.')
    else showToast('Não foi possível copiar. Use Ctrl+C.', { tone: 'error' })
  }

  async function saveToCommonplace(range: Range) {
    const text = fragmentTextFrom(editor.state.doc.textBetween(range.from, range.to, '\n', '\n'))
    clearSelection()
    const result: AddFragmentResult = await window.inkbound
      .addFragment({ kind: 'phrase', title: '', text, source: '', meaning: '', tagIds: [] })
      .catch((error: unknown) => ({ status: 'failed', message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível guardar no Commonplace. ${result.message}`, { tone: 'error' })
      return
    }
    void libraryData.reload() // a contagem do Commonplace na sidebar
    showToast('Guardado no Commonplace.', {
      action: { label: 'Desfazer', onClick: () => void undoSave(result.fragment.id) }
    })
  }

  // Desfazer: o fragmento vai para a lixeira do Commonplace, como ao excluir no mural.
  async function undoSave(fragmentId: string) {
    const result: TrashFragmentResult = await window.inkbound
      .trashFragment(fragmentId)
      .catch((error: unknown) => ({ status: 'failed', message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível desfazer. ${result.message}`, { tone: 'error' })
      return
    }
    void libraryData.reload()
    showToast('O trecho saiu do Commonplace.')
  }

  return (
    <div
      ref={toolbar}
      role="toolbar"
      aria-label="Trecho selecionado no Brainstorm"
      className={styles.toolbar}
      // Até saber onde fica, a barra existe (para medir a largura) mas não aparece.
      style={place ? { top: place.top, left: place.left } : { visibility: 'hidden' }}
      // Clicar num botão não pode tirar a seleção do texto (o Copiar precisa dela).
      onMouseDown={(event) => event.preventDefault()}
    >
      <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => bring(range)}>
        <ArrowLeftIcon />
        Trazer para o manuscrito
      </button>
      <button type="button" className={styles.button} onClick={copy}>
        Copiar
      </button>
      <button type="button" className={styles.button} onClick={() => void saveToCommonplace(range)}>
        Guardar no Commonplace
      </button>
    </div>
  )
}

/**
 * O trecho selecionado no texto do editor, ou null. Vem da seleção do navegador:
 * assim, ao clicar em outro lugar (no manuscrito, por exemplo), ela some daqui.
 * Enquanto o botão do mouse está apertado (arrastando para selecionar), fica null:
 * a barra só aparece quando a pessoa solta o botão.
 */
function useSelectedRange(editor: Editor): Range | null {
  const [range, setRange] = useState<Range | null>(null)

  useEffect(() => {
    const dom = editor.view.dom
    let dragging = false

    function read() {
      if (dragging) return
      const selection = window.getSelection()
      const { anchorNode, focusNode } = selection ?? {}
      if (!selection || selection.isCollapsed || !anchorNode || !focusNode) return setRange(null)
      if (!dom.contains(anchorNode) || !dom.contains(focusNode)) return setRange(null)
      const anchor = editor.view.posAtDOM(anchorNode, selection.anchorOffset)
      const focus = editor.view.posAtDOM(focusNode, selection.focusOffset)
      const from = Math.min(anchor, focus)
      const to = Math.max(anchor, focus)
      // Só espaços (ou só a quebra entre dois parágrafos) não contam como trecho.
      if (editor.state.doc.textBetween(from, to, '\n', '\n').trim() === '') return setRange(null)
      setRange((old) => (old && old.from === from && old.to === to ? old : { from, to }))
    }

    function onMouseDown() {
      dragging = true
      setRange(null)
    }

    function onMouseUp() {
      if (!dragging) return
      dragging = false
      read()
    }

    document.addEventListener('selectionchange', read)
    dom.addEventListener('mousedown', onMouseDown)
    document.addEventListener('mouseup', onMouseUp)
    return () => {
      document.removeEventListener('selectionchange', read)
      dom.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('mouseup', onMouseUp)
    }
  }, [editor])

  return range
}
