import type { Editor } from '@tiptap/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { StructureNode } from '../../../../shared/manuscript'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { LANGUAGE_NAMES } from '../../lib/format'
import { findPath, visiblePath } from '../../lib/structure'
import { useOpenBook } from '../book/OpenBookProvider'
import { BrainstormToggle } from '../brainstorm/BrainstormPanel'
import { CharactersToggle } from '../characters/CharactersPanel'
import { CommonplaceToggle } from '../commonplace/CommonplaceDrawer'
import { useNameClicks, useNameHighlights } from '../characters/useCharacterNames'
import { useCommenting, useTextComments } from '../comments/useComments'
import { useReferencing } from '../references/useReferencing'
import { PageIllustrations, usePageIllustrations } from '../illustrations/PageIllustrations'
import { GrammarCount, GrammarMenu } from '../grammar/GrammarControls'
import { useGrammarChecking, useGrammarMarks } from '../grammar/useGrammar'
import toolbar from './EditorToolbar.module.css'
import { AlignSpacing, alignmentPads, currentPads, naturalTops, setPads } from './align-paragraphs'
import { useStructure } from './StructureProvider'
import { useFindInText } from './useFindInText'
import { PaperHeading, paperClass, proseClass, SaveStatusLabel, TextBody, TopBar, WordCount } from './TextParts'
import { useStoredText, useTextEditor } from './useSceneText'
import styles from './SplitView.module.css'

// Manuscrito lado a lado (design: Bilingual.dc.html): as duas versões da mesma
// cena em colunas, cada uma com o próprio editor e o próprio salvamento.
// - Uma rolagem só para as duas colunas.
// - Parágrafos numerados, para comparar as versões.
// - Sem barra de formatação, como no design: Ctrl+B, Ctrl+I e Ctrl+U valem na coluna do cursor.
// - Ctrl+Shift+L leva o cursor para a outra coluna.
// - "Alinhar parágrafos" (D4, começa ligado): o parágrafo N de cada idioma começa na
//   mesma altura; e a sidebar vira um trilho fino enquanto o lado a lado está aberto.
// Quem usa recria o componente a cada cena (key), e cada coluna salva ao sair.
export function SplitView({ path }: { path: StructureNode[] }) {
  const { languages, setAutoRail, alignParagraphs, setAlignParagraphs } = useStructure()

  // Os editores das colunas, para o Ctrl+Shift+L saber onde está o cursor e para alinhar.
  const editors = useRef(new Map<Language, Editor>())
  const [editorsVersion, setEditorsVersion] = useState(0)
  const registerEditor = useCallback((language: Language, editor: Editor | null) => {
    if (editor) editors.current.set(language, editor)
    else editors.current.delete(language)
    setEditorsVersion((value) => value + 1)
  }, [])

  // Enquanto o lado a lado está aberto, a sidebar vira o trilho (e volta ao sair).
  useEffect(() => {
    setAutoRail(true)
    return () => setAutoRail(false)
  }, [setAutoRail])

  // Alinhar parágrafos: recalcula quando o texto de uma coluna muda ou o tamanho muda
  // (quebra de linha diferente), um quadro depois, para medir a tela já desenhada.
  useEffect(() => {
    const list = languages.flatMap((language) => editors.current.get(language) ?? [])
    if (list.length < 2 || !alignParagraphs) {
      for (const editor of list) setPads(editor, [])
      return
    }
    const [first, second] = list as [Editor, Editor]
    let frame = 0
    // Observa cada parágrafo (a caixa do texto em si é esticada pela folha e não muda
    // de tamanho quando um parágrafo cresce); a lista é refeita a cada alinhamento.
    // Começar a observar um elemento sempre manda um aviso com o tamanho atual dele.
    // Por isso cada aviso é comparado com a última altura guardada, e só uma mudança
    // de verdade pede outro alinhamento. Sem essa conferência, observar de novo a cada
    // alinhamento pedia outro alinhamento, num ciclo a cada quadro, para sempre.
    // (O espaço do alinhamento é padding, que fica fora dessa altura: não conta.)
    const heights = new WeakMap<Element, number>()
    const observer = new ResizeObserver((entries) => {
      let changed = false
      for (const { target, contentRect } of entries) {
        if (heights.get(target) !== contentRect.height) changed = true
        heights.set(target, contentRect.height)
      }
      if (changed) schedule()
    })
    const observeParagraphs = () => {
      observer.disconnect()
      for (const editor of [first, second]) {
        for (const element of Array.from(editor.view.dom.children)) observer.observe(element)
        // As ilustrações em cima do texto (D8b): quando chegam, empurram os parágrafos.
        const top = editor.view.dom.closest('article')?.querySelector('[data-illustrations="top"]')
        if (top) observer.observe(top)
      }
    }
    const realign = () => {
      observeParagraphs()
      const tops = (editor: Editor) =>
        naturalTops(
          Array.from(editor.view.dom.children).map((element) => element.getBoundingClientRect().top),
          currentPads(editor)
        )
      const { padA, padB } = alignmentPads(tops(first), tops(second))
      setPads(first, padA)
      setPads(second, padB)
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(realign)
    }
    first.on('update', schedule)
    second.on('update', schedule)
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      first.off('update', schedule)
      second.off('update', schedule)
      observer.disconnect()
    }
  }, [languages, alignParagraphs, editorsVersion])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey && event.shiftKey && !event.altKey && event.code === 'KeyL') {
        event.preventDefault()
        const list = languages.flatMap((language) => editors.current.get(language) ?? [])
        const focused = list.findIndex((editor) => editor.isFocused)
        list[(focused + 1) % list.length]?.commands.focus() // nenhum com o cursor: vai para o primeiro
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [languages])

  return (
    <div className={styles.screen}>
      {/* "Brainstorm" e "Commonplace" aqui trocam o lado a lado pela folha do idioma atual, com o painel ao lado. */}
      <TopBar
        className={styles.bar}
        path={path}
        tools={
          <>
            <BrainstormToggle />
            <CommonplaceToggle />
            <CharactersToggle />
          </>
        }
        right={
          <>
          {/* O corretor (G2): um botão só para as duas colunas. */}
          <GrammarMenu className={toolbar.button} />
          <label className={styles.align}>
            <input
              type="checkbox"
              checked={alignParagraphs}
              onChange={(event) => setAlignParagraphs(event.target.checked)}
            />
            Alinhar parágrafos
          </label>
          </>
        }
      />
      <p className={styles.notice}>
        {languages.length > 2
          ? 'Versões independentes: editar uma nunca muda as outras. Nada é traduzido.'
          : 'Duas versões independentes: editar uma nunca muda a outra. Nada é traduzido.'}
      </p>
      {/* Uma coluna por idioma, todas na mesma linha (com três idiomas, três colunas). */}
      <div className={styles.columns} style={{ gridTemplateColumns: `repeat(${languages.length}, minmax(0, 1fr))` }}>
        {languages.map((language) => (
          <SplitColumn key={language} path={path} language={language} onEditor={registerEditor} />
        ))}
      </div>
    </div>
  )
}

interface ColumnProps {
  path: StructureNode[]
  language: Language
  onEditor(language: Language, editor: Editor | null): void
}

// Uma coluna: carrega o texto deste idioma e, se der certo, mostra o editor.
function SplitColumn({ path, language, onEditor }: ColumnProps) {
  const text = useStoredText(language, path[path.length - 1]!.id)
  const languagePath = useLanguagePath(path, language)

  if (text.status === 'ok') {
    return <ColumnEditor path={languagePath} language={language} initialDoc={text.doc} onEditor={onEditor} />
  }
  // Carregando (é rápido) ou erro: a folha aparece, mas sem editor. Um texto que
  // não pôde ser lido nunca vira página em branco (que, salva, apagaria o texto).
  return (
    <section className={styles.column} aria-label={LANGUAGE_NAMES[language]}>
      <ColumnHeader language={language} />
      <article className={`${paperClass} ${styles.columnPaper}`}>
        <PaperHeading path={languagePath} language={language} />
        {text.status === 'failed' && (
          <p className={styles.error}>Não foi possível abrir este texto. {text.message}</p>
        )}
      </article>
    </section>
  )
}

function ColumnEditor({ path, language, initialDoc, onEditor }: ColumnProps & { initialDoc: RichTextDoc | null }) {
  const sceneHidden = visiblePath(path).length < path.length
  // Cada coluna tem os comentários do idioma dela (os textos são independentes).
  const comments = useTextComments(language, path[path.length - 1]!.id)
  const names = useNameHighlights()
  const grammarMarks = useGrammarMarks(language)
  const [extensions] = useState(() => [...comments.extensions, names.extension, grammarMarks.extension, AlignSpacing])
  const { editor, status, words, isEmpty } = useTextEditor({
    sceneId: path[path.length - 1]!.id,
    language,
    initialDoc,
    label: `${sceneHidden ? 'Texto do capítulo' : 'Texto da cena'} em ${LANGUAGE_NAMES[language]}`,
    className: proseClass,
    extensions
  })
  useNameClicks(editor, names)
  useFindInText(editor) // um trecho achado pela busca rápida (só a coluna do idioma dele tem)
  // Sem barra de formatação no lado a lado: comenta-se com Ctrl+M e liga-se com Ctrl+L,
  // na coluna do cursor.
  const paper = useRef<HTMLElement>(null)
  const commenting = useCommenting(editor, comments, paper)
  const referencing = useReferencing(editor, language, paper)
  const grammar = useGrammarChecking(editor, grammarMarks, paper)
  const illustrations = usePageIllustrations(path)

  useEffect(() => {
    onEditor(language, editor)
    return () => onEditor(language, null)
  }, [editor, language, onEditor])

  return (
    <section className={styles.column} aria-label={LANGUAGE_NAMES[language]}>
      <ColumnHeader language={language}>
        <GrammarCount summary={grammar.summary} onNext={grammar.next} />
        <WordCount words={words} />
        <SaveStatusLabel status={status} />
      </ColumnHeader>
      <article ref={paper} className={`${paperClass} ${styles.columnPaper} ${styles.numbered}`}>
        <PaperHeading path={path} language={language} />
        <PageIllustrations illustrations={illustrations.top} language={language} where="top" />
        <TextBody editor={editor} isEmpty={isEmpty} />
        <PageIllustrations illustrations={illustrations.bottom} language={language} where="bottom" />
        {commenting.layer}
        {referencing.layer}
        {grammar.layer}
      </article>
    </section>
  )
}

// "PORTUGUÊS · 2.231 palavras · Salvo", em cima de cada coluna.
function ColumnHeader({ language, children }: { language: Language; children?: React.ReactNode }) {
  return (
    <header className={styles.columnHeader}>
      <span className={styles.columnName}>{LANGUAGE_NAMES[language].toUpperCase()}</span>
      {children && <span className={styles.columnMeta}>{children}</span>}
    </header>
  )
}

/**
 * O caminho até a cena com os títulos num idioma (os títulos do capítulo e da cena
 * na folha). No idioma da árvore, vem da própria árvore, que está sempre atualizada;
 * no outro idioma, é lido do livro.
 */
function useLanguagePath(path: StructureNode[], language: Language): StructureNode[] {
  const { folderName } = useOpenBook()
  const structure = useStructure()
  const sceneId = path[path.length - 1]!.id
  const isTreeLanguage = language === structure.language
  const [other, setOther] = useState<StructureNode[] | null>(null)

  useEffect(() => {
    if (isTreeLanguage) return
    let current = true
    window.inkbound.getStructure(folderName, language).then(
      (result) => {
        if (current && result.status === 'ok') setOther(findPath(result.nodes, sceneId))
      },
      () => {} // sem os títulos deste idioma, a folha mostra só "CHAPTER 2"
    )
    return () => {
      current = false
    }
  }, [folderName, language, sceneId, isTreeLanguage])

  if (isTreeLanguage) return path
  // Enquanto lê (ou se não conseguir), sem títulos: nunca o título do outro idioma.
  return other ?? path.map((node) => ({ ...node, title: '' }))
}
