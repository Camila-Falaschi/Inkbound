import type { Editor } from '@tiptap/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Language } from '../../../../shared/book'
import { docPlainText } from '../../../../shared/rich-text'
import { CloseIcon } from '../../components/icons'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { useStructure } from '../manuscript/StructureProvider'
import { LinkPicker } from '../timeline/LinkPicker'
import { markReference, referenceRangesIn, unmarkReference, type ReferenceRange } from './reference-mark'
import { findTarget, firstSentence, referenceTargets, type ReferenceTarget } from './targets'
import popover from '../comments/CommentPopover.module.css'
import styles from './ReferenceCard.module.css'

// As referências de um texto do manuscrito (etapa R1):
// - ligar um trecho a outro capítulo ou cena: Ctrl+L (ou o botão da barra) com um
//   trecho selecionado abre a busca dos destinos;
// - clicar num trecho ligado abre o quadrinho "Referência": para onde ele leva, a
//   primeira frase de lá, "Ir ao trecho" (Alt+← volta), "Trocar o destino" e "Tirar o link".
// Como os comentários, o quadrinho fica logo abaixo do trecho, dentro da folha.

const POPOVER_WIDTH = 380

/** O quadrinho aberto: escolher o destino (de um trecho novo ou de um que já tem) ou ver um. */
type Open =
  | { mode: 'pick'; from: number; to: number; referenceId: string }
  | { mode: 'view'; referenceId: string }

/**
 * Referências no texto: devolve "start" (para o botão da barra) e o quadrinho
 * ("layer"), que quem usa põe dentro da folha (position: relative).
 */
export function useReferencing(editor: Editor, language: Language, paper: React.RefObject<HTMLElement | null>) {
  const { folderName } = useOpenBook()
  const { navigate } = useNavigation()
  const structure = useStructure()
  const nodes = structure.state.status === 'ok' ? structure.state.nodes : null
  const targets = useMemo(() => (nodes ? referenceTargets(nodes) : []), [nodes])
  const [open, setOpen] = useState<Open | null>(null)
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null)

  /** O trecho de uma referência, como está no texto agora (ou null, se saiu do texto). */
  const rangeOf = useCallback(
    (referenceId: string): ReferenceRange | null =>
      referenceRangesIn(editor.state.doc).find((range) => range.referenceId === referenceId) ?? null,
    [editor]
  )

  /** Abre a busca para ligar o trecho selecionado. */
  const start = useCallback(() => {
    const { from, to, empty } = editor.state.selection
    if (empty || editor.state.doc.textBetween(from, to, ' ', ' ').trim() === '') return
    setOpen({ mode: 'pick', from, to, referenceId: crypto.randomUUID() })
  }, [editor])

  // Ctrl+L liga (atalho do design), com o cursor neste texto.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey && !event.shiftKey && !event.altKey && event.code === 'KeyL' && editor.isFocused) {
        event.preventDefault()
        start()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editor, start])

  // Clicar num trecho ligado abre a referência (se não estiver selecionando texto).
  // Num trecho que também tem comentário aberto, vale o comentário.
  useEffect(() => {
    const dom = editor.view.dom
    function onClick(event: MouseEvent) {
      if (!editor.state.selection.empty || !(event.target instanceof HTMLElement)) return
      if (event.target.closest('[data-open-comment]')) return
      const id = event.target.closest('[data-reference-id]')?.getAttribute('data-reference-id')
      if (id) setOpen({ mode: 'view', referenceId: id })
    }
    dom.addEventListener('click', onClick)
    return () => dom.removeEventListener('click', onClick)
  }, [editor])

  // O quadrinho fica logo abaixo do fim do trecho, alinhado com o começo dele, sem
  // passar das bordas da folha (como o dos comentários).
  useLayoutEffect(() => {
    const box = paper.current
    const range = open ? (open.mode === 'pick' ? open : rangeOf(open.referenceId)) : null
    if (!box || !range) {
      setPlace(null)
      return
    }
    const rect = box.getBoundingClientRect()
    const startAt = editor.view.coordsAtPos(range.from)
    const endAt = editor.view.coordsAtPos(range.to)
    setPlace({
      top: endAt.bottom - rect.top + 8,
      left: Math.max(16, Math.min(startAt.left - rect.left, rect.width - POPOVER_WIDTH - 16))
    })
  }, [open, editor, paper, rangeOf])

  const close = useCallback(() => setOpen(null), [])

  // De volta ao texto, com o cursor no fim do trecho (sem a seleção por cima).
  function backToText(at: number) {
    setOpen(null)
    editor.chain().focus().setTextSelection(Math.min(at, editor.state.doc.content.size)).run()
  }

  function pick(target: ReferenceTarget) {
    if (open?.mode !== 'pick') return
    markReference(editor, open.from, Math.min(open.to, editor.state.doc.content.size), open.referenceId, target.id)
    backToText(open.to)
  }

  let content: React.ReactNode = null
  if (open?.mode === 'pick') {
    content = (
      <div className={styles.picker} style={{ width: POPOVER_WIDTH }}>
        <LinkPicker
          label="Ligar o trecho a"
          emptyText="O livro ainda não tem capítulos."
          options={targets.map((target) => ({
            id: target.id,
            label: target.label,
            hint: target.kind === 'chapter' ? 'Capítulo' : 'Cena'
          }))}
          onPick={(id) => {
            const target = targets.find((item) => item.id === id)
            if (target) pick(target)
          }}
          onClose={() => backToText(open.to)}
        />
      </div>
    )
  } else if (open) {
    const range = rangeOf(open.referenceId)
    if (range) {
      const target = nodes ? findTarget(nodes, targets, range.targetId) : null
      content = (
        <ReferenceCard
          target={target}
          folderName={folderName}
          language={language}
          onGo={(sceneId) => {
            setOpen(null)
            navigate({ name: 'book', folderName, view: 'manuscript', sceneId })
          }}
          onChange={() => setOpen({ mode: 'pick', from: range.from, to: range.to, referenceId: range.referenceId })}
          onRemove={() => {
            unmarkReference(editor, range)
            backToText(range.to)
          }}
          onClose={close}
        />
      )
    }
  }

  const layer = content && (
    <div
      // Até saber onde fica, existe (para medir) mas não aparece.
      style={
        place
          ? { position: 'absolute', zIndex: 3, top: place.top, left: place.left }
          : { position: 'absolute', visibility: 'hidden' }
      }
    >
      {content}
    </div>
  )

  return { start, layer }
}

interface CardProps {
  /** Para onde leva; null = o destino não existe mais (foi para a lixeira, por exemplo). */
  target: ReferenceTarget | null
  folderName: string
  language: Language
  onGo(sceneId: string): void
  onChange(): void
  onRemove(): void
  onClose(): void
}

/** O quadrinho "Referência" (ManuscriptDark.dc.html, o painel "Reference"). */
function ReferenceCard({ target, folderName, language, onGo, onChange, onRemove, onClose }: CardProps) {
  const ref = useRef<HTMLDivElement>(null)
  // A primeira frase do destino, no idioma deste texto. undefined = lendo.
  const [sentence, setSentence] = useState<string | undefined>(undefined)
  const sceneId = target?.sceneId ?? null

  useEffect(() => {
    if (!sceneId) return
    let current = true
    void window.inkbound
      .getSceneText(folderName, language, sceneId)
      .catch(() => null)
      .then((result) => {
        if (current) setSentence(result?.status === 'ok' && result.doc ? firstSentence(docPlainText(result.doc)) : '')
      })
    return () => {
      current = false
    }
  }, [folderName, language, sceneId])

  useEffect(() => {
    // Espera o quadrinho aparecer para pôr o foco; clicar fora fecha.
    const frame = requestAnimationFrame(() => ref.current?.focus())
    function onPointer(event: MouseEvent) {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) onClose()
    }
    document.addEventListener('mousedown', onPointer, true)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('mousedown', onPointer, true)
    }
  }, [onClose])

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Referência"
      tabIndex={-1}
      className={popover.popover}
      style={{ width: POPOVER_WIDTH }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
        }
      }}
    >
      <div className={popover.cardHead}>
        <span className={popover.title}>Referência</span>
        <button type="button" className={popover.close} aria-label="Fechar a referência" onClick={onClose}>
          <CloseIcon size={11} />
        </button>
      </div>
      {target ? (
        <div className={styles.target}>
          <span className={styles.leads}>Leva a</span>
          <span className={styles.targetLabel}>{target.label}</span>
        </div>
      ) : (
        <p className={styles.missing}>O destino não existe mais (talvez esteja na lixeira).</p>
      )}
      {target && sentence !== undefined && (
        <p className={popover.quote}>{sentence ? `“${sentence}”` : 'O texto de lá ainda está vazio.'}</p>
      )}
      <div className={`${popover.actions} ${styles.actions}`}>
        <button type="button" className={popover.secondary} onClick={onRemove}>
          Tirar o link
        </button>
        <button type="button" className={popover.secondary} onClick={onChange}>
          Trocar o destino
        </button>
        <button
          type="button"
          className={popover.primary}
          disabled={!sceneId}
          title="Alt+← volta para cá"
          onClick={() => sceneId && onGo(sceneId)}
        >
          Ir ao trecho
        </button>
      </div>
    </div>
  )
}
