import { closeHistory } from '@tiptap/pm/history'
import { Slice } from '@tiptap/pm/model'
import { Selection } from '@tiptap/pm/state'
import type { Editor } from '@tiptap/react'
import { useEffect, useRef } from 'react'
import type { Language } from '../../../../shared/book'
import type { StructureNode } from '../../../../shared/manuscript'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { HistoryIcon } from '../../components/icons'
import { visiblePath } from '../../lib/structure'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { BrainstormToggle } from '../brainstorm/BrainstormPanel'
import { sliceForManuscript } from '../brainstorm/selection'
import { EditorToolbar } from './EditorToolbar'
import { registerManuscriptInserter } from './open-text'
import { useStructure } from './StructureProvider'
import { PaperHeading, paperClass, proseClass, SaveStatusLabel, TextBody, TopBar, WordCount } from './TextParts'
import { useTextEditor } from './useSceneText'
import styles from './SceneEditor.module.css'

// A folha do Manuscrito com o editor de texto, para uma cena num idioma.
// Quando o capítulo tem uma cena só, ela fica escondida e a página é "do capítulo".
// Carregar, salvar e contar palavras ficam em useSceneText.ts.
// Com o Brainstorm ao lado, as partes desta tela entram na grade do ManuscriptScreen
// (ver SceneEditor.module.css); o painel em si fica lá, fora desta tela.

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
  const { brainstormOpen } = useStructure()
  const scene = path[path.length - 1]!
  const sceneHidden = visiblePath(path).length < path.length
  const { editor, status, words, isEmpty } = useTextEditor({
    sceneId: scene.id,
    language,
    initialDoc,
    label: sceneHidden ? 'Texto do capítulo' : 'Texto da cena',
    className: proseClass
  })
  useBringInFromBrainstorm(editor)

  return (
    <div className={styles.screen} data-brainstorm={brainstormOpen || undefined}>
      <TopBar
        className={styles.bar}
        path={path}
        tools={<BrainstormToggle />}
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
          <EditorToolbar editor={editor} />
        </div>

        <div className={styles.paperArea}>
          <article className={`${paperClass} ${styles.page}`}>
            <PaperHeading path={path} language={language} />
            <TextBody editor={editor} isEmpty={isEmpty} />
          </article>
        </div>
      </div>
    </div>
  )
}

/**
 * "Trazer para o manuscrito" (no painel do Brainstorm): o trecho entra no cursor,
 * como ao colar, se a pessoa já clicou no texto desta página; senão, no fim do
 * texto, como parágrafo novo (e não grudado no último parágrafo).
 * Depois o cursor fica logo depois do trecho, e Ctrl+Z desfaz como qualquer edição
 * (só o texto: a marca "usado no Cap. N" no Brainstorm sai pelo Desfazer do aviso).
 */
function useBringInFromBrainstorm(editor: Editor) {
  // Se a pessoa já pôs o cursor no texto desta página (clique ou Tab). Antes disso,
  // o cursor do editor fica parado no começo do texto, sem ela ter escolhido.
  const cursorChosen = useRef(false)
  // O foco que o próprio "Trazer" dá ao editor não conta como escolha: senão, depois
  // de um Desfazer (que devolve o cursor ao começo), o próximo trecho entraria lá.
  const focusingOurselves = useRef(false)

  useEffect(() => {
    const onFocus = () => {
      if (!focusingOurselves.current) cursorChosen.current = true
    }
    editor.on('focus', onFocus)
    return () => {
      editor.off('focus', onFocus)
    }
  }, [editor])

  useEffect(
    () =>
      registerManuscriptInserter((piece) => {
        // Só a formatação que este editor conhece (ver sliceForManuscript).
        const slice = Slice.fromJSON(editor.schema, sliceForManuscript(piece, Object.keys(editor.schema.marks)))
        const { tr } = editor.state
        if (cursorChosen.current) {
          tr.replaceSelection(slice)
        } else {
          // Parágrafos inteiros (um trecho do meio de um parágrafo vem "aberto", para
          // se juntar a outro parágrafo; fechado, ele vira um parágrafo só dele).
          const paragraphs = new Slice(slice.content, 0, 0)
          const end = tr.doc.content.size
          tr.replace(editor.isEmpty ? 0 : end, end, paragraphs) // página vazia: no lugar da linha vazia
          tr.setSelection(Selection.atEnd(tr.doc))
        }
        // Um passo só do Ctrl+Z, separado do que foi digitado antes (closeHistory).
        editor.view.dispatch(closeHistory(tr).scrollIntoView())
        // O cursor fica onde o trecho terminou. view.focus() avisa do foco na hora
        // (o focus() do TipTap espera o próximo quadro), então a marcação abaixo vale.
        focusingOurselves.current = true
        editor.view.focus()
        focusingOurselves.current = false

        // O Desfazer do aviso "Trazido para…": só se o texto não mudou desde então,
        // senão desfaria outra coisa (o que a pessoa escreveu depois).
        const after = editor.state.doc
        return () => {
          if (editor.isDestroyed || !editor.state.doc.eq(after)) return false
          editor.commands.undo()
          return true
        }
      }),
    [editor]
  )
}
