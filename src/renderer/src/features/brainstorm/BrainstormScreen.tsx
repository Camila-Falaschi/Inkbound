import { useEffect, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { useOpenBook } from '../book/OpenBookProvider'
import { BookUnavailable } from '../book/OverviewScreen'
import { EditorToolbar } from '../manuscript/EditorToolbar'
import { paperClass, proseClass, SaveStatusLabel, SimpleTopBar, TextBody, WordCount } from '../manuscript/TextParts'
import { useAutosaveEditor } from '../manuscript/useSceneText'
import styles from './BrainstormScreen.module.css'

// Brainstorm do livro: as ideias e cenas originais da história, de antes de escrever
// o livro de verdade (a história pode mudar por completo). O design não tem esta
// página: ela segue a folha do Manuscrito, com o mesmo papel, fonte e barra de
// formatação, mas é UMA página só, contínua, sem capítulos e sem idioma.
// O salvamento automático é o mesmo do Manuscrito (useAutosaveEditor).

type LoadedText =
  | { status: 'loading' }
  | { status: 'ok'; doc: RichTextDoc | null }
  | { status: 'failed'; message: string }

export function BrainstormScreen() {
  const { folderName, state: bookState } = useOpenBook()
  const [text, setText] = useState<LoadedText>({ status: 'loading' })

  useEffect(() => {
    let current = true // ignora a resposta se a pessoa já saiu deste livro
    void window.inkbound
      .getBrainstorm(folderName)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (!current) return
        setText(
          result.status === 'ok' ? { status: 'ok', doc: result.doc } : { status: 'failed', message: result.message }
        )
      })
    return () => {
      current = false
    }
  }, [folderName])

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
  return <BrainstormEditor key={folderName} initialDoc={text.doc} lang={lang} />
}

function BrainstormEditor({ initialDoc, lang }: { initialDoc: RichTextDoc | null; lang: Language }) {
  const { folderName } = useOpenBook()
  const { editor, status, words, isEmpty } = useAutosaveEditor({
    initialDoc,
    saveDoc: (doc) => window.inkbound.saveBrainstorm(folderName, doc),
    lang,
    label: 'Texto do Brainstorm',
    className: proseClass
  })

  return (
    <div className={styles.screen}>
      <SimpleTopBar
        title="Brainstorm"
        right={
          <>
            <WordCount words={words} />
            <SaveStatusLabel status={status} />
          </>
        }
      />

      <div className={styles.toolbarRow}>
        <EditorToolbar editor={editor} />
      </div>

      <div className={styles.paperArea}>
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
    </div>
  )
}
