import type { Editor } from '@tiptap/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Language } from '../../../../shared/book'
import { useToast } from '../../components/Toast'
import { LANGUAGE_NAMES } from '../../lib/format'
import { useOpenBook } from '../book/OpenBookProvider'
import { GrammarCard } from './GrammarCard'
import {
  GrammarMarks,
  paragraphsIn,
  refreshGrammar,
  visibleGrammarRanges,
  type GrammarLookup,
  type GrammarRange
} from './grammar-marks'
import { PAUSE_MS, pendingTexts, reviewedIssues, reviewTexts } from './grammar-review'
import { onReviewAll, useGrammarAuto } from './grammar-settings'
import {
  addGrammarException,
  exceptionFor,
  filterFor,
  keepAll,
  loadGrammarWords,
  removeGrammarException,
  scopeWording,
  useGrammarWords
} from './grammar-words'

// O corretor numa folha do manuscrito (G2). Em duas partes, como os nomes dos personagens:
// - useGrammarMarks, ANTES de criar o editor: a extensão que desenha os sublinhados;
// - useGrammarChecking, DEPOIS: quando revisar, a contagem e o quadrinho de um erro.
//
// Quando revisar:
// - "Revisar enquanto escrevo" ligado: o texto todo ao abrir e, depois, um pouco depois de
//   cada pausa na digitação, só os parágrafos que mudaram (os outros já estão guardados);
// - "Revisar tudo": o texto inteiro agora, mesmo com a revisão enquanto escreve desligada.
//   Desligada, os sublinhados ficam até o trecho mudar (ele não é revisado de novo sozinho).

const POPOVER_WIDTH = 340

/** Antes de criar o editor: a extensão dos sublinhados desta folha. */
export function useGrammarMarks(language: Language) {
  const auto = useGrammarAuto()
  // Aparecem? Começa como "revisar enquanto escrevo"; o "Revisar tudo" liga.
  const visible = useRef(auto)
  // O que não é erro neste livro (G3): lido de novo a cada folha aberta (os nomes mudam).
  const { folderName } = useOpenBook()
  const words = useGrammarWords(folderName)
  useEffect(() => {
    void loadGrammarWords(folderName)
  }, [folderName])
  const filter = useMemo(() => (words ? filterFor(words, language) : keepAll), [words, language])
  const latestFilter = useRef(filter)
  latestFilter.current = filter
  const [lookup] = useState(() => (): GrammarLookup => ({
    visible: visible.current,
    issuesOf: (text) => {
      const issues = reviewedIssues(language, text)
      return issues && latestFilter.current(text, issues)
    }
  }))
  const [extension] = useState(() => GrammarMarks.configure({ lookup }))
  return { extension, visible, lookup, language, folderName, filter }
}

export type GrammarMarksHandle = ReturnType<typeof useGrammarMarks>

/** O que a folha mostra perto da contagem de palavras. */
export type GrammarSummary =
  | { state: 'off' }
  | { state: 'checking' }
  | { state: 'done'; count: number }
  | { state: 'problem'; message: string }

/**
 * Depois de criar o editor: revisa quando deve, conta os erros e abre o quadrinho de um
 * (clicando no sublinhado, ou em "N sugestões", que leva ao próximo). O quadrinho
 * ("layer") vai dentro da folha (position: relative).
 */
export function useGrammarChecking(editor: Editor, marks: GrammarMarksHandle, paper: React.RefObject<HTMLElement | null>) {
  const { visible, lookup, language, folderName, filter } = marks
  const auto = useGrammarAuto()
  const showToast = useToast()
  const [checking, setChecking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [count, setCount] = useState(0)
  const [shown, setShown] = useState(visible.current)
  const running = useRef(false)
  const again = useRef(false)

  const recount = useCallback(() => {
    if (!editor.isDestroyed) setCount(visibleGrammarRanges(editor, lookup()).length)
  }, [editor, lookup])

  /** Revisa os parágrafos que ainda não foram revisados (com o texto de agora). */
  const review = useCallback(async () => {
    if (running.current) {
      again.current = true // termina a revisão em andamento e faz outra
      return
    }
    running.current = true
    try {
      do {
        again.current = false
        const pending = pendingTexts(
          language,
          paragraphsIn(editor.state.doc).map((paragraph) => paragraph.text)
        )
        if (pending.length === 0) break
        setChecking(true)
        const failure = await reviewTexts(language, pending, () => {
          if (editor.isDestroyed) return false
          setProblem(null)
          refreshGrammar(editor)
          recount()
          return true
        })
        if (editor.isDestroyed) return
        if (failure) {
          setProblem(failure)
          again.current = false
          return
        }
      } while (again.current)
    } catch (error) {
      setProblem(String(error))
    } finally {
      running.current = false
      if (!editor.isDestroyed) setChecking(false)
    }
  }, [editor, language, recount])

  // Revisar enquanto escrevo: ligar mostra e revisa; desligar esconde tudo.
  useEffect(() => {
    visible.current = auto
    setShown(auto)
    refreshGrammar(editor)
    recount()
    if (!auto) return
    void review()
    let timer: ReturnType<typeof setTimeout> | undefined
    const onUpdate = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (!transaction.docChanged) return
      clearTimeout(timer)
      timer = setTimeout(() => void review(), PAUSE_MS)
    }
    editor.on('update', onUpdate)
    return () => {
      clearTimeout(timer)
      editor.off('update', onUpdate)
    }
  }, [auto, editor, review, recount, visible])

  // O texto mudou: o parágrafo editado perde o sublinhado até ser revisado de novo.
  useEffect(() => {
    editor.on('update', recount)
    return () => {
      editor.off('update', recount)
    }
  }, [editor, recount])

  // Mudou o que não é erro (aqui ou na outra coluna): redesenha, sem revisar de novo.
  useEffect(() => {
    refreshGrammar(editor)
    recount()
  }, [editor, filter, recount])

  // "Revisar tudo": mostra e revisa agora, mesmo com a revisão enquanto escreve desligada.
  useEffect(
    () =>
      onReviewAll(() => {
        visible.current = true
        setShown(true)
        refreshGrammar(editor)
        recount()
        void review()
      }),
    [editor, review, recount, visible]
  )

  // --- O quadrinho de um erro ------------------------------------------------------

  // O erro aberto e o texto do trecho quando ele abriu (para trocar só se não mudou).
  type Open = { range: GrammarRange; original: string }
  const [open, setOpenState] = useState<Open | null>(null)
  const setOpen = useCallback(
    (range: GrammarRange | null) =>
      setOpenState(
        range && !editor.isDestroyed ? { range, original: editor.state.doc.textBetween(range.from, range.to, '', '\n') } : null
      ),
    [editor]
  )
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null)

  // Clicar num sublinhado abre o quadrinho dele. Num trecho com comentário ou referência,
  // vale o comentário ou a referência (os quadrinhos deles abrem pelo mesmo clique).
  useEffect(() => {
    const dom = editor.view.dom
    function onClick(event: MouseEvent) {
      if (!editor.state.selection.empty || !(event.target instanceof HTMLElement)) return
      if (!event.target.closest('[data-grammar]')) return
      if (event.target.closest('[data-open-comment], [data-reference-id]')) return
      const at = editor.view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
      if (at === undefined) return
      const range = visibleGrammarRanges(editor, lookup()).find((item) => item.from <= at && at <= item.to)
      if (range) setOpen(range)
    }
    dom.addEventListener('click', onClick)
    return () => dom.removeEventListener('click', onClick)
  }, [editor, lookup, setOpen])

  // Com o texto mudando, o quadrinho aberto só continua se o erro ainda estiver lá.
  useEffect(() => {
    if (!open) return
    const onUpdate = () => {
      const still = visibleGrammarRanges(editor, lookup()).some(
        (item) => item.from === open.range.from && item.to === open.range.to
      )
      if (!still) setOpen(null)
    }
    editor.on('update', onUpdate)
    return () => {
      editor.off('update', onUpdate)
    }
  }, [editor, lookup, open, setOpen])

  // Logo abaixo do fim do trecho, alinhado com o começo, sem passar da folha (como as referências).
  useLayoutEffect(() => {
    const box = paper.current
    if (!box || !open || editor.isDestroyed) {
      setPlace(null)
      return
    }
    const rect = box.getBoundingClientRect()
    const startAt = editor.view.coordsAtPos(open.range.from)
    const endAt = editor.view.coordsAtPos(open.range.to)
    setPlace({
      top: endAt.bottom - rect.top + 8,
      left: Math.max(16, Math.min(startAt.left - rect.left, rect.width - POPOVER_WIDTH - 16))
    })
  }, [open, editor, paper])

  /** "N sugestões": vai ao próximo erro depois do cursor (do começo, no fim) e abre. */
  const next = useCallback(() => {
    const ranges = visibleGrammarRanges(editor, lookup())
    if (ranges.length === 0) return
    const cursor = editor.state.selection.to
    const target = ranges.find((range) => range.from >= cursor && !(open && range.from === open.range.from)) ?? ranges[0]!
    editor.chain().focus().setTextSelection(target.from).run()
    const { node } = editor.view.domAtPos(target.from)
    const element = node instanceof Element ? node : node.parentElement
    element?.scrollIntoView({ block: 'center' })
    setOpen(target)
  }, [editor, lookup, open, setOpen])

  /** Troca o trecho pela sugestão (Ctrl+Z desfaz), se o trecho ainda for o mesmo. */
  function accept({ range, original }: Open, replacement: string) {
    setOpen(null)
    if (editor.state.doc.textBetween(range.from, range.to, '', '\n') !== original) return
    editor
      .chain()
      .focus()
      .command(({ tr }) => {
        tr.insertText(replacement, range.from, range.to)
        return true
      })
      .run()
    // O parágrafo mudou: revisa de novo (mesmo com a revisão enquanto escreve desligada),
    // para os outros erros dele continuarem aparecendo.
    void review()
  }

  /** Os botões do quadrinho que dizem "isto não é erro" (G3). Desfazer pelo aviso. */
  async function except({ range }: Open, action: 'ignore' | 'word' | 'rule') {
    setOpen(null)
    editor.commands.focus()
    const paragraph = paragraphsIn(editor.state.doc).find(
      (item) => item.start <= range.from && range.to <= item.start + item.text.length
    )
    if (!paragraph) return
    const issue = { ...range.issue, offset: range.from - paragraph.start }
    const input = exceptionFor(action, paragraph.text, issue, language)
    const added = await addGrammarException(folderName, input)
    if (typeof added === 'string') {
      showToast(`Não foi possível guardar. ${added}`, { tone: 'error' })
      return
    }
    showToast(scopeWording(folderName).done(action, input.value), {
      action: { label: 'Desfazer', onClick: () => void removeGrammarException(folderName, added.id) }
    })
  }

  const layer = open && (
    <div
      style={
        place
          ? { position: 'absolute', zIndex: 3, top: place.top, left: place.left }
          : { position: 'absolute', visibility: 'hidden' }
      }
    >
      <GrammarCard
        issue={open.range.issue}
        original={open.original}
        languageName={LANGUAGE_NAMES[language]}
        width={POPOVER_WIDTH}
        scope={folderName}
        onAccept={(replacement) => accept(open, replacement)}
        onIgnore={() => void except(open, 'ignore')}
        onAddWord={() => void except(open, 'word')}
        onDisableRule={() => void except(open, 'rule')}
        onClose={() => {
          setOpen(null)
          editor.commands.focus()
        }}
      />
    </div>
  )

  let summary: GrammarSummary
  if (problem) summary = { state: 'problem', message: problem }
  else if (!shown) summary = { state: 'off' }
  else if (checking) summary = { state: 'checking' }
  else summary = { state: 'done', count }

  return { summary, next, layer }
}
