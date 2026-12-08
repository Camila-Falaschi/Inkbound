import { useEffect, useRef, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { StructureNode } from '../../../../shared/manuscript'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { CloseIcon, FocusIcon, HistoryIcon } from '../../components/icons'
import { visiblePath } from '../../lib/structure'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { BrainstormToggle } from '../brainstorm/BrainstormPanel'
import { CharactersToggle } from '../characters/CharactersPanel'
import { CommonplaceToggle } from '../commonplace/CommonplaceDrawer'
import { useNameClicks, useNameHighlights } from '../characters/useCharacterNames'
import { useCommenting, useTextComments } from '../comments/useComments'
import { GrammarCount } from '../grammar/GrammarControls'
import { useGrammarChecking, useGrammarMarks } from '../grammar/useGrammar'
import { PageIllustrations, usePageIllustrations } from '../illustrations/PageIllustrations'
import { useReferencing } from '../references/useReferencing'
import { EditorToolbar } from './EditorToolbar'
import { SelectionBar } from './SelectionBar'
import { useStructure } from './StructureProvider'
import { PaperHeading, paperClass, proseClass, SaveStatusLabel, TextBody, TopBar, WordCount } from './TextParts'
import { useFindInText } from './useFindInText'
import { useWriteAtEnd } from './useWriteAtEnd'
import { useInsertTarget } from './useInsertTarget'
import { useTextEditor } from './useSceneText'
import styles from './SceneEditor.module.css'

// A folha do Manuscrito com o editor de texto, para uma cena num idioma.
// Quando o capítulo tem uma cena só, ela fica escondida e a página é "do capítulo".
// Carregar, salvar e contar palavras ficam em useSceneText.ts.
// Com um painel ao lado (Brainstorm ou Commonplace), as partes desta tela entram na
// grade do ManuscriptScreen (ver SceneEditor.module.css); o painel em si fica lá, fora desta tela.
// Modo foco (D3; Ctrl+Shift+F ou o botão da barra; Esc sai): sem a sidebar (o App a
// esconde), sem as abas de idioma e a barra de formatação; uma barrinha flutuante
// aparece em cima do trecho selecionado.

interface SceneEditorProps {
  /** Caminho da raiz até a cena: [parte, capítulo, cena] ou [capítulo, cena]. */
  path: StructureNode[]
  /** Idioma do texto. Trocar de idioma cria um editor novo (ver a "key" em ManuscriptScreen). */
  language: Language
  /** Texto gravado; null = a cena ainda não tem texto. */
  initialDoc: RichTextDoc | null
}

export function SceneEditor({ path, language, initialDoc }: SceneEditorProps) {
  const { folderName } = useOpenBook()
  const { navigate } = useNavigation()
  const { brainstormOpen, commonplaceOpen, charactersOpen, focusMode, setFocusMode } = useStructure()
  const scene = path[path.length - 1]!
  const sceneHidden = visiblePath(path).length < path.length
  const comments = useTextComments(language, scene.id)
  const names = useNameHighlights()
  const grammarMarks = useGrammarMarks(language)
  // Criadas uma vez: o destaque dos comentários deste texto, dos nomes dos personagens
  // e dos erros achados pelo corretor (G2).
  const [extensions] = useState(() => [...comments.extensions, names.extension, grammarMarks.extension])
  const { editor, status, words, isEmpty } = useTextEditor({
    sceneId: scene.id,
    language,
    initialDoc,
    label: sceneHidden ? 'Texto do capítulo' : 'Texto da cena',
    className: proseClass,
    extensions
  })
  useNameClicks(editor, names) // com o painel de personagens aberto, clicar num nome mostra o personagem
  useInsertTarget(editor) // recebe trechos do Brainstorm ao lado e da gaveta do Commonplace
  useFindInText(editor) // um trecho achado pela busca rápida (Ctrl+K): rola até ele e seleciona
  useWriteAtEnd(editor) // "Continuar" do Início: o cursor vai para o fim do texto
  // Comentar (Ctrl+M ou o botão da barra) e abrir um comentário (clicando no trecho).
  const paper = useRef<HTMLElement>(null)
  const commenting = useCommenting(editor, comments, paper)

  // Ctrl+Shift+F entra e sai do modo foco; Esc sai.
  // - Com o cursor no texto: o Esc é pego antes de chegar ao editor (o ProseMirror usa o
  //   Esc para "selecionar o bloco em volta", o que mudaria a seleção).
  // - Em outro lugar: só se nada mais usou o Esc antes (um quadrinho aberto fecha primeiro).
  useEffect(() => {
    function onKeyDownFirst(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !focusMode) return
      if (event.target instanceof Node && editor.view.dom.contains(event.target)) {
        event.preventDefault()
        event.stopPropagation()
        setFocusMode(false)
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey && event.shiftKey && !event.altKey && event.code === 'KeyF') {
        event.preventDefault()
        setFocusMode(!focusMode)
      } else if (event.key === 'Escape' && focusMode && !event.defaultPrevented) {
        setFocusMode(false)
      }
    }
    window.addEventListener('keydown', onKeyDownFirst, true)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDownFirst, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [editor, focusMode, setFocusMode])
  // Ligar um trecho a outro capítulo ou cena (Ctrl+L ou o botão) e abrir a referência.
  const referencing = useReferencing(editor, language, paper)
  // O corretor (G2): quando revisar, a contagem e o quadrinho de um erro.
  const grammar = useGrammarChecking(editor, grammarMarks, paper)
  // As ilustrações desta folha (D8b), só para ver.
  const illustrations = usePageIllustrations(path)

  return (
    <div
      className={styles.screen}
      data-beside={brainstormOpen || commonplaceOpen || charactersOpen || undefined}
      data-focus={focusMode || undefined}
    >
      <TopBar
        className={styles.bar}
        path={path}
        languageTabs={!focusMode}
        tools={
          focusMode ? (
            // Como no design: "Modo foco · Esc para sair", e um botão para voltar.
            <span className={styles.focusPill}>
              Modo foco · Esc para sair
              <button
                type="button"
                className={styles.focusExit}
                aria-label="Sair do modo foco (Esc)"
                title="Sair do modo foco (Esc)"
                onClick={() => setFocusMode(false)}
              >
                <CloseIcon size={10} />
              </button>
            </span>
          ) : (
            <>
              <BrainstormToggle />
              <CommonplaceToggle />
              <CharactersToggle />
            </>
          )
        }
        right={
          <>
            <GrammarCount summary={grammar.summary} onNext={grammar.next} />
            <WordCount words={words} />
            <SaveStatusLabel status={status} />
            {!focusMode && (
              <button
                type="button"
                className={styles.iconButton}
                aria-label="Modo foco (Ctrl+Shift+F)"
                title="Modo foco (Ctrl+Shift+F)"
                onClick={() => setFocusMode(true)}
              >
                <FocusIcon />
              </button>
            )}
            {/* Histórico de versões (relógio), como no design. Ao sair daqui, o texto pendente é salvo. */}
            <button
              type="button"
              className={styles.iconButton}
              aria-label="Histórico de versões"
              title="Histórico de versões"
              onClick={() => navigate({ name: 'book', folderName, view: 'history', sceneId: scene.id })}
            >
              <HistoryIcon />
            </button>
          </>
        }
      />

      {/* A barra de formatação e a folha. Com o Brainstorm ao lado, esta parte rola sozinha. */}
      <div className={styles.textArea}>
        {!focusMode && (
          <div className={styles.toolbarRow}>
            <EditorToolbar editor={editor} onComment={commenting.start} onReference={referencing.start} grammar />
          </div>
        )}

        <div className={styles.paperArea}>
          <article ref={paper} className={`${paperClass} ${styles.page}`}>
            <PaperHeading path={path} language={language} />
            <PageIllustrations illustrations={illustrations.top} language={language} where="top" />
            <TextBody editor={editor} isEmpty={isEmpty} />
            <PageIllustrations illustrations={illustrations.bottom} language={language} where="bottom" />
            {commenting.layer}
            {referencing.layer}
            {grammar.layer}
            {focusMode && (
              <SelectionBar editor={editor} paper={paper} onComment={commenting.start} onReference={referencing.start} />
            )}
          </article>
        </div>
      </div>
    </div>
  )
}
