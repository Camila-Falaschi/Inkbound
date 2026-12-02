import { useRef, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { StructureNode } from '../../../../shared/manuscript'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { HistoryIcon } from '../../components/icons'
import { visiblePath } from '../../lib/structure'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { BrainstormToggle } from '../brainstorm/BrainstormPanel'
import { CharactersToggle } from '../characters/CharactersPanel'
import { CommonplaceToggle } from '../commonplace/CommonplaceDrawer'
import { useNameClicks, useNameHighlights } from '../characters/useCharacterNames'
import { useCommenting, useTextComments } from '../comments/useComments'
import { useReferencing } from '../references/useReferencing'
import { EditorToolbar } from './EditorToolbar'
import { useStructure } from './StructureProvider'
import { PaperHeading, paperClass, proseClass, SaveStatusLabel, TextBody, TopBar, WordCount } from './TextParts'
import { useFindInText } from './useFindInText'
import { useInsertTarget } from './useInsertTarget'
import { useTextEditor } from './useSceneText'
import styles from './SceneEditor.module.css'

// A folha do Manuscrito com o editor de texto, para uma cena num idioma.
// Quando o capítulo tem uma cena só, ela fica escondida e a página é "do capítulo".
// Carregar, salvar e contar palavras ficam em useSceneText.ts.
// Com um painel ao lado (Brainstorm ou Commonplace), as partes desta tela entram na
// grade do ManuscriptScreen (ver SceneEditor.module.css); o painel em si fica lá, fora desta tela.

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
  const { brainstormOpen, commonplaceOpen, charactersOpen } = useStructure()
  const scene = path[path.length - 1]!
  const sceneHidden = visiblePath(path).length < path.length
  const comments = useTextComments(language, scene.id)
  const names = useNameHighlights()
  // Criadas uma vez: o destaque dos comentários deste texto e dos nomes dos personagens.
  const [extensions] = useState(() => [...comments.extensions, names.extension])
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
  // Comentar (Ctrl+M ou o botão da barra) e abrir um comentário (clicando no trecho).
  const paper = useRef<HTMLElement>(null)
  const commenting = useCommenting(editor, comments, paper)
  // Ligar um trecho a outro capítulo ou cena (Ctrl+L ou o botão) e abrir a referência.
  const referencing = useReferencing(editor, language, paper)

  return (
    <div className={styles.screen} data-beside={brainstormOpen || commonplaceOpen || charactersOpen || undefined}>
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
            <WordCount words={words} />
            <SaveStatusLabel status={status} />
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
        <div className={styles.toolbarRow}>
          <EditorToolbar editor={editor} onComment={commenting.start} onReference={referencing.start} />
        </div>

        <div className={styles.paperArea}>
          <article ref={paper} className={`${paperClass} ${styles.page}`}>
            <PaperHeading path={path} language={language} />
            <TextBody editor={editor} isEmpty={isEmpty} />
            {commenting.layer}
            {referencing.layer}
          </article>
        </div>
      </div>
    </div>
  )
}
