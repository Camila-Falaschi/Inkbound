import { useEditorState, type Editor } from '@tiptap/react'
import { useEffect, useRef, useState } from 'react'
import type { Language } from '../../../../shared/book'
import { TOPIC, type RichTextDoc } from '../../../../shared/rich-text'
import { ListIcon } from '../../components/icons'
import { PanelToggle } from '../../components/PanelToggle'
import { readFlag, writeFlag } from '../../lib/preferences'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { BookUnavailable } from '../book/OverviewScreen'
import { EditorToolbar, ToolButton, toolButtonWithText } from '../manuscript/EditorToolbar'
import { paperClass, proseClass, SaveStatusLabel, SimpleTopBar, TextBody, WordCount } from '../manuscript/TextParts'
import { useAutosaveEditor } from '../manuscript/useSceneText'
import { ReusedBadgeMenu, useBadgesFollowStructure, useBrainstormExtensions } from './ReusedMarks'
import { TopicIndex } from './TopicIndex'
import { toggleTopic } from './topics-extension'
import { useBrainstormText } from './useBrainstormText'
import styles from './BrainstormScreen.module.css'

// Brainstorm do livro: as ideias e cenas originais da história, de antes de escrever
// o livro de verdade (a história pode mudar por completo). O design não tem esta
// página: ela segue a folha do Manuscrito, com o mesmo papel, fonte e barra de
// formatação, mas é UMA página só, contínua, sem capítulos e sem idioma.
// Para se achar nela (ajuste 39), os títulos a dividem em temas, com um índice ao lado
// (TopicIndex.tsx).
// O salvamento automático é o mesmo do Manuscrito (useAutosaveEditor).
// Ao lado do manuscrito, o Brainstorm aparece só para consulta (BrainstormPanel.tsx).

/** writeAtEnd: abre com o cursor no fim do texto (ao promover uma seed a livro). */
export function BrainstormScreen({ writeAtEnd }: { writeAtEnd: boolean }) {
  const { folderName, state: bookState } = useOpenBook()
  const text = useBrainstormText(folderName)

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />
  if (text.status === 'failed') {
    // Como nas cenas: um texto que não dá para ler mostra o erro, nunca uma página
    // vazia (que, salva por cima, apagaria o que estava lá).
    return (
      <p className={styles.failure} role="alert">
        Não foi possível abrir o Brainstorm. {text.message}
      </p>
    )
  }
  if (text.status === 'loading' || bookState.status !== 'ok') return null

  // O Brainstorm não tem idioma; para o navegador (lang), vale o primeiro idioma do livro.
  const lang = bookState.overview.book.languages[0] ?? 'pt-BR'
  return <BrainstormEditor key={folderName} initialDoc={text.doc} lang={lang} writeAtEnd={writeAtEnd} />
}

// Quanto as duas barras presas cobrem do alto da folha (o mesmo valor em --topics-top, no CSS).
const BARS_HEIGHT = 116

interface BrainstormEditorProps {
  initialDoc: RichTextDoc | null
  lang: Language
  writeAtEnd: boolean
}

function BrainstormEditor({ initialDoc, lang, writeAtEnd }: BrainstormEditorProps) {
  const { folderName } = useOpenBook()
  const { replace } = useNavigation()
  const extensions = useBrainstormExtensions() // com a marca "usado no Cap. N"
  const { editor, status, words, isEmpty } = useAutosaveEditor({
    initialDoc,
    saveDoc: (doc) => window.inkbound.saveBrainstorm(folderName, doc),
    lang,
    label: 'Texto do Brainstorm',
    className: proseClass,
    extensions,
    barsAbove: true // as barras presas no alto (ajuste 10)
  })
  useBadgesFollowStructure(editor)

  const [indexOpen, setIndexOpen] = useState(() => readFlag('brainstormIndex', true))
  const searchField = useRef<HTMLInputElement>(null)
  function toggleIndex(open: boolean) {
    setIndexOpen(open)
    writeFlag('brainstormIndex', open)
  }

  // Ctrl+F procura no Brainstorm (e abre o índice, onde fica o campo).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.ctrlKey || event.shiftKey || event.altKey || event.code !== 'KeyF') return
      event.preventDefault()
      setIndexOpen(true)
      requestAnimationFrame(() => searchField.current?.select())
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Livro que acabou de nascer de uma seed: o cursor vai para o fim do texto, pronto
  // para continuar escrevendo. Depois o pedido sai da rota (voltar a esta tela pelo
  // histórico não mexe no cursor de novo).
  useEffect(() => {
    if (!writeAtEnd) return
    editor.commands.focus('end')
    replace({ name: 'book', folderName, view: 'brainstorm' })
    // Só ao abrir: "replace" muda a cada passo do histórico.
  }, [writeAtEnd, editor])

  return (
    <div className={styles.screen}>
      <SimpleTopBar
        className={styles.bar}
        title="Brainstorm"
        right={
          <>
            <PanelToggle
              icon={<ListIcon size={14} />}
              label="Índice"
              pressed={indexOpen}
              titles={{ on: 'Esconder o índice', off: 'Mostrar o índice dos temas' }}
              onToggle={() => toggleIndex(!indexOpen)}
            />
            <WordCount words={words} />
            <SaveStatusLabel status={status} />
          </>
        }
      />

      <div className={styles.toolbarRow}>
        <EditorToolbar editor={editor}>
          <TopicButton editor={editor} />
        </EditorToolbar>
      </div>

      <div className={styles.paperArea}>
        {indexOpen && (
          <div className={styles.index}>
            <TopicIndex editor={editor} top={BARS_HEIGHT} searchRef={searchField} />
          </div>
        )}
        <article className={`${paperClass} ${styles.page}`}>
          <div className={styles.label}>BRAINSTORM</div>
          <p className={styles.intro}>
            As ideias e cenas originais da história. Ela pode mudar por completo no livro: o que estiver aqui fica
            guardado.
          </p>
          <TextBody
            editor={editor}
            isEmpty={isEmpty}
            hint="Escreva aqui as ideias, cenas e rascunhos da história…"
          />
        </article>
      </div>
      <ReusedBadgeMenu editor={editor} />
    </div>
  )
}

/** "Tema": a linha do cursor vira o título de um tema (ou deixa de ser). */
function TopicButton({ editor }: { editor: Editor }) {
  const pressed = useEditorState({ editor, selector: (snapshot) => snapshot.editor.isActive(TOPIC) })
  return (
    <ToolButton
      label="Transformar a linha em título de um tema (Ctrl+T)"
      pressed={pressed}
      className={toolButtonWithText}
      onClick={() => toggleTopic(editor)}
    >
      Tema
    </ToolButton>
  )
}
