import { isSeparatorText } from '../../../../shared/separator-text'
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LANGUAGES, type Language } from '../../../../shared/book'
import type { GrammarScope } from '../../../../shared/grammar'
import { useToast } from '../../components/Toast'
import { LANGUAGE_NAMES } from '../../lib/format'
import { fieldRanges, linesIn, segmentsOf, type FieldRange } from './field-ranges'
import { GrammarCard } from './GrammarCard'
import { GrammarCount, GrammarScopeMenu } from './GrammarControls'
import { onReviewAll, useGrammarAuto } from './grammar-settings'
import { PAUSE_MS, pendingTexts, reviewedIssues, reviewTexts } from './grammar-review'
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
import { guessLanguage } from './guess-language'
import type { GrammarSummary } from './useGrammar'
import './grammar-marks.css'
import styles from './useFieldGrammar.module.css'

// O corretor num campo de texto simples (ajuste 25): a ideia de uma quest, os fragmentos e a
// sinopse de um livro (ajuste 26).
// Funciona como na folha do manuscrito (os mesmos sublinhados, o mesmo quadrinho, o mesmo
// "Revisar enquanto escrevo"), com três diferenças:
//
// - o campo continua um <textarea> comum, e o que se guarda continua texto puro. Um
//   <textarea> não sabe sublinhar: por cima dele vai uma cópia transparente do texto, com
//   a mesma letra e as mesmas margens, onde só os sublinhados aparecem;
// - numa quest ou num fragmento não há livro: o que não é erro vem da lista do Stories Board
//   e do Commonplace (scope null). Na sinopse, vem da lista do livro (scope = a pasta dele);
// - numa quest ou num fragmento, o idioma é um palpite pelo texto (guessLanguage), e dá para
//   trocar na barra do campo. Na sinopse, o idioma é o do campo ("language").
//
// Uso: useFieldGrammar no formulário; <GrammarFieldBox> em volta do <textarea>;
// <GrammarFieldBar> onde a contagem de sugestões deve aparecer.

const POPOVER_WIDTH = 340

interface FieldGrammarOptions {
  field: React.RefObject<HTMLTextAreaElement | null>
  text: string
  /** false = sem corretor (num fragmento "Palavra": ela guarda justamente palavras raras). */
  enabled?: boolean
  /** De quem é a lista do que não é erro: a pasta do livro, ou null (quests e fragmentos). */
  scope?: GrammarScope
  /** O idioma do campo, quando já se sabe. Sem ele, o palpite. */
  language?: Language
}

export function useFieldGrammar({ field, text, enabled = true, scope = null, language: fixed }: FieldGrammarOptions) {
  const auto = useGrammarAuto()
  const showToast = useToast()
  // Aparecem? Começa como "revisar enquanto escrevo"; o "Revisar tudo" liga.
  const [shown, setShown] = useState(auto)
  const [checking, setChecking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  // Chegou uma revisão: redesenha (os erros ficam guardados fora do React).
  const [, redraw] = useReducer((count: number) => count + 1, 0)
  // null = automático.
  const [chosen, setChosen] = useState<Language | null>(null)
  const guessed = useMemo(() => guessLanguage(text), [text])
  const language = fixed ?? chosen ?? guessed

  const words = useGrammarWords(scope)
  useEffect(() => {
    void loadGrammarWords(scope)
  }, [scope])
  const filter = useMemo(() => (words ? filterFor(words, language) : keepAll), [words, language])

  const ranges =
    enabled && shown
      ? fieldRanges(text, (line) => {
          const issues = reviewedIssues(language, line)
          return issues && filter(line, issues)
        })
      : []

  // --- Revisar ---------------------------------------------------------------------

  const latest = useRef({ text, language, enabled })
  latest.current = { text, language, enabled }
  const alive = useRef(true)
  const running = useRef(false)
  const again = useRef(false)

  /** Revisa as linhas que ainda não foram revisadas (com o texto e o idioma de agora). */
  const review = useCallback(async () => {
    if (running.current) {
      again.current = true // termina a revisão em andamento e faz outra
      return
    }
    running.current = true
    try {
      do {
        again.current = false
        const now = latest.current
        if (!now.enabled) break
        const pending = pendingTexts(
          now.language,
          linesIn(now.text)
            .map((line) => line.text)
            .filter((line) => !isSeparatorText(line))
        )
        if (pending.length === 0) break
        setChecking(true)
        const failure = await reviewTexts(now.language, pending, () => {
          if (alive.current) redraw()
          return alive.current
        })
        if (!alive.current) return
        setProblem(failure)
        if (failure) break
      } while (again.current)
    } catch (error) {
      if (alive.current) setProblem(String(error))
    } finally {
      running.current = false
      if (alive.current) setChecking(false)
    }
  }, [])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Ligar a revisão mostra e revisa já; desligar esconde. O mesmo ao trocar o idioma à mão
  // e ao voltar a um tipo de fragmento que o corretor revisa.
  useEffect(() => {
    setShown(auto)
    if (auto) void review()
  }, [auto, chosen, enabled, review])

  // Enquanto ela escreve: só depois de uma pausa.
  useEffect(() => {
    if (!auto) return
    const timer = setTimeout(() => void review(), PAUSE_MS)
    return () => clearTimeout(timer)
  }, [auto, text, review])

  // "Revisar tudo": mostra e revisa agora, mesmo com a revisão enquanto escreve desligada.
  useEffect(
    () =>
      onReviewAll(() => {
        setShown(true)
        void review()
      }),
    [review]
  )

  // --- O quadrinho de um erro ------------------------------------------------------

  const [openAt, setOpenAt] = useState<{ from: number; to: number; original: string } | null>(null)
  // Só continua aberto se o erro ainda estiver no mesmo lugar, com o mesmo texto.
  const open =
    (openAt &&
      text.slice(openAt.from, openAt.to) === openAt.original &&
      ranges.find((range) => range.from === openAt.from && range.to === openAt.to)) ||
    null

  const show = useCallback(
    (range: FieldRange) => {
      setOpenAt({ from: range.from, to: range.to, original: latest.current.text.slice(range.from, range.to) })
    },
    [setOpenAt]
  )
  const close = useCallback(() => {
    setOpenAt(null)
    field.current?.focus()
  }, [field])

  /** "N sugestões": vai ao próximo erro depois do cursor (do começo, no fim) e abre. */
  function next() {
    const box = field.current
    if (!box || ranges.length === 0) return
    const cursor = box.selectionEnd
    const target = ranges.find((range) => range.from >= cursor && range.from !== open?.from) ?? ranges[0]!
    box.focus()
    box.setSelectionRange(target.from, target.from)
    show(target)
  }

  /** Troca o trecho pela sugestão. Pelo próprio navegador, para o Ctrl+Z desfazer. */
  function accept(range: FieldRange, replacement: string) {
    const box = field.current
    setOpenAt(null)
    if (!box) return
    box.focus()
    box.setSelectionRange(range.from, range.to)
    if (replacement === '') document.execCommand('delete')
    else document.execCommand('insertText', false, replacement)
    // A linha mudou: revisa de novo (mesmo com a revisão enquanto escreve desligada), para
    // os outros erros dela continuarem aparecendo. Depois de o texto novo chegar aqui.
    setTimeout(() => void review(), 0)
  }

  /** Os botões do quadrinho que dizem "isto não é erro". Desfazer pelo aviso. */
  async function except(range: FieldRange, action: 'ignore' | 'word' | 'rule') {
    close()
    const input = exceptionFor(action, range.line, range.issue, language)
    const added = await addGrammarException(scope, input)
    if (typeof added === 'string') {
      showToast(`Não foi possível guardar. ${added}`, { tone: 'error' })
      return
    }
    showToast(scopeWording(scope).done(action, input.value), {
      action: { label: 'Desfazer', onClick: () => void removeGrammarException(scope, added.id) }
    })
  }

  let summary: GrammarSummary
  if (problem) summary = { state: 'problem', message: problem }
  else if (!shown) summary = { state: 'off' }
  else if (checking) summary = { state: 'checking' }
  else summary = { state: 'done', count: ranges.length }

  return {
    field,
    text,
    enabled,
    scope,
    /** O idioma é fixo (o do campo): a barra não mostra a escolha. */
    fixedLanguage: fixed !== undefined,
    ranges,
    open,
    language,
    guessed,
    chosen,
    choose: setChosen,
    summary,
    show,
    close,
    next,
    accept,
    except
  }
}

export type FieldGrammar = ReturnType<typeof useFieldGrammar>

/** Em volta do <textarea>: os sublinhados por cima dele e o quadrinho do erro aberto. */
export function GrammarFieldBox({
  grammar,
  className = '',
  children
}: {
  grammar: FieldGrammar
  className?: string
  children: React.ReactNode
}) {
  const { field, text, ranges, open, show } = grammar
  const copy = useRef<HTMLDivElement>(null)

  // A cópia fica exatamente em cima do texto do campo: a mesma letra, as mesmas margens e a
  // mesma largura (a barra de rolagem do campo tira um pouco dela).
  useLayoutEffect(() => {
    const from = field.current
    const to = copy.current
    if (!from || !to) return
    function match() {
      const style = getComputedStyle(from!)
      for (const name of COPIED) to!.style[name] = style[name]
      to!.style.left = `${from!.offsetLeft + from!.clientLeft}px`
      to!.style.top = `${from!.offsetTop + from!.clientTop}px`
      to!.style.width = `${from!.clientWidth}px`
      to!.style.height = `${from!.clientHeight}px`
      to!.scrollTop = from!.scrollTop
    }
    match()
    const resize = new ResizeObserver(match)
    resize.observe(from)
    const follow = () => {
      to.scrollTop = from.scrollTop
    }
    from.addEventListener('scroll', follow)
    return () => {
      resize.disconnect()
      from.removeEventListener('scroll', follow)
    }
    // O texto muda a altura, a rolagem e a barra de rolagem.
  }, [field, text])

  // Os sublinhados deixam o mouse passar (ele é do campo). Clicar em cima de um abre o
  // quadrinho dele; em cima de um, o mouse vira a mãozinha.
  const spots = useRef(ranges)
  spots.current = ranges
  useEffect(() => {
    const box = field.current
    if (!box) return
    const under = (event: MouseEvent) => {
      const marks = [...(copy.current?.querySelectorAll('[data-grammar]') ?? [])]
      const index = marks.findIndex((mark) =>
        [...mark.getClientRects()].some(
          (rect) =>
            event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom
        )
      )
      return index < 0 ? undefined : spots.current[index]
    }
    const onClick = (event: MouseEvent) => {
      if (box.selectionStart !== box.selectionEnd) return
      const range = under(event)
      if (range) show(range)
    }
    const onMove = (event: MouseEvent) => {
      box.style.cursor = under(event) ? 'pointer' : ''
    }
    box.addEventListener('click', onClick)
    box.addEventListener('mousemove', onMove)
    return () => {
      box.removeEventListener('click', onClick)
      box.removeEventListener('mousemove', onMove)
    }
  }, [field, show])

  const openIndex = open ? ranges.indexOf(open) : -1
  // O campo pode estar rolado: mostra o erro aberto antes de pôr o quadrinho embaixo dele.
  useLayoutEffect(() => {
    const box = field.current
    const mark = copy.current?.querySelectorAll<HTMLElement>('[data-grammar]')[openIndex]
    if (!box || !mark) return
    if (mark.offsetTop < box.scrollTop || mark.offsetTop + mark.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = mark.offsetTop - box.clientHeight / 2
    }
    box.scrollIntoView({ block: 'nearest' })
  }, [field, openIndex])

  return (
    <div className={`${styles.box} ${className}`}>
      {children}
      <div ref={copy} className={styles.copy} aria-hidden="true">
        {segmentsOf(text, ranges).map((segment, index) =>
          segment.range ? (
            <span key={index} className={`ink-grammar ink-grammar-${segment.range.issue.kind}`} data-grammar="">
              {segment.text}
            </span>
          ) : (
            segment.text
          )
        )}
        {/* Uma quebra de linha no fim só ocupa a linha se houver algo depois dela. */}
        {'\u200b'}
      </div>
      {open && (
        <FloatingCard
          key={open.from}
          anchor={() => copy.current?.querySelectorAll('[data-grammar]')[openIndex] ?? null}
          // Num campo dentro de um <dialog>, o quadrinho fica nele: o resto da página está
          // atrás dele e não recebe cliques.
          container={copy.current?.closest('dialog') ?? document.body}
        >
          <GrammarCard
            issue={open.issue}
            original={text.slice(open.from, open.to)}
            languageName={LANGUAGE_NAMES[grammar.language]}
            width={POPOVER_WIDTH}
            scope={grammar.scope}
            onAccept={(replacement) => grammar.accept(open, replacement)}
            onIgnore={() => void grammar.except(open, 'ignore')}
            onAddWord={() => void grammar.except(open, 'word')}
            onDisableRule={() => void grammar.except(open, 'rule')}
            onClose={grammar.close}
          />
        </FloatingCard>
      )}
    </div>
  )
}

const COPIED = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'fontVariantLigatures',
  'fontFeatureSettings',
  'fontKerning',
  'letterSpacing',
  'wordSpacing',
  'lineHeight',
  'textAlign',
  'textIndent',
  'tabSize',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft'
] as const

/**
 * O quadrinho, solto na janela (fora do papel ou do pergaminho, que cortariam as bordas
 * dele): embaixo do trecho ou, sem lugar, em cima. Acompanha a rolagem.
 */
function FloatingCard({
  anchor,
  container,
  children
}: {
  anchor(): Element | null
  container: Element
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const find = useRef(anchor)
  find.current = anchor
  useLayoutEffect(() => {
    function place() {
      const card = ref.current
      const lines = find.current()?.getClientRects()
      const first = lines?.[0]
      const last = lines?.[lines.length - 1]
      if (!card || !first || !last) return
      const height = card.offsetHeight
      const below = last.bottom + 8
      card.style.top = `${below + height <= window.innerHeight - 8 ? below : Math.max(8, first.top - 8 - height)}px`
      card.style.left = `${Math.max(16, Math.min(first.left, window.innerWidth - POPOVER_WIDTH - 16))}px`
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [])
  return createPortal(
    <div ref={ref} className={styles.floating}>
      {children}
    </div>,
    container
  )
}

/** A barra do campo: o botão "Revisar", a contagem de sugestões e o idioma. */
export function GrammarFieldBar({ grammar }: { grammar: FieldGrammar }) {
  if (!grammar.enabled) return null
  return (
    <div className={styles.bar}>
      <GrammarScopeMenu scope={grammar.scope} side="left" className={styles.button} />
      {grammar.text.trim() !== '' && <GrammarCount summary={grammar.summary} onNext={grammar.next} />}
      {grammar.text.trim() !== '' && !grammar.fixedLanguage && (
        <select
          className={styles.language}
          aria-label="Idioma do texto, para o corretor"
          title="Idioma do texto, para o corretor"
          value={grammar.chosen ?? ''}
          onChange={(event) => grammar.choose(LANGUAGES.find((language) => language === event.target.value) ?? null)}
          // Esc fecha a lista, não o formulário.
          onKeyDown={(event) => event.key === 'Escape' && event.stopPropagation()}
        >
          <option value="">{LANGUAGE_NAMES[grammar.guessed]} (automático)</option>
          {LANGUAGES.map((language) => (
            <option key={language} value={language}>
              {LANGUAGE_NAMES[language]}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
