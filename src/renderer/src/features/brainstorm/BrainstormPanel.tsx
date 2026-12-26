import { EditorContent, type Editor } from '@tiptap/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { docWordCount, type RichTextDoc } from '../../../../shared/rich-text'
import { BrainstormIcon, CloseIcon, ListIcon, LockIcon } from '../../components/icons'
import { PanelToggle } from '../../components/PanelToggle'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { readFlag, writeFlag } from '../../lib/preferences'
import { useOpenBook } from '../book/OpenBookProvider'
import { trackSave } from '../manuscript/open-text'
import { useStructure } from '../manuscript/StructureProvider'
import { useReadOnlyEditor } from '../manuscript/TextParts'
import { ReusedBadgeMenu, useBadgesFollowStructure, useBrainstormExtensions } from './ReusedMarks'
import { SelectionActions } from './SelectionActions'
import { TopicIndex } from './TopicIndex'
import { useBrainstormText } from './useBrainstormText'
import styles from './BrainstormPanel.module.css'

// O Brainstorm ao lado do manuscrito (design: EarlierVersion.dc.html, onde ele se
// chamava "versão anterior"). Serve para consultar e reaproveitar enquanto se
// escreve, então aqui o texto é só leitura. Ao selecionar um trecho, aparece a
// barra com "Trazer para o manuscrito", "Copiar" e "Guardar no Commonplace"
// (SelectionActions). Para escrever no Brainstorm, "Abrir para editar" leva à
// página dele (BrainstormScreen).
// O seletor de capítulo do design não se aplica: o Brainstorm é uma página só. No lugar
// dele, "Índice" abre a lista dos temas e a busca, acima do texto (ajuste 39).

/** Botão "Brainstorm" na barra do manuscrito: mostra ou esconde o painel. */
export function BrainstormToggle() {
  const { brainstormOpen, setBrainstormOpen } = useStructure()
  return (
    <PanelToggle
      icon={<BrainstormIcon size={14} />}
      label="Brainstorm"
      pressed={brainstormOpen}
      titles={{ on: 'Fechar o Brainstorm', off: 'Ver o Brainstorm ao lado do texto (só leitura)' }}
      onToggle={() => setBrainstormOpen(!brainstormOpen)}
    />
  )
}

/**
 * O painel com o texto do Brainstorm. O texto é lido quando o painel aparece.
 * Quem usa deve deixá-lo fora da página da cena (ver ManuscriptScreen), para que
 * trocar de capítulo não o recarregue nem perca a rolagem dele.
 */
export function BrainstormPanel({ className }: { className?: string }) {
  const { folderName } = useOpenBook()
  const { languages, setBrainstormOpen } = useStructure()
  const { navigate } = useNavigation()
  const text = useBrainstormText(folderName)
  const scrollArea = useRef<HTMLDivElement>(null)
  const [indexOpen, setIndexOpen] = useState(() => readFlag('brainstormPanelIndex', false))
  // Onde o índice aparece: fora da área que rola, mas desenhado por quem tem o editor (PanelText).
  const [indexPlace, setIndexPlace] = useState<HTMLDivElement | null>(null)

  let content: React.ReactNode = null // carregando: é rápido
  if (text.status === 'failed') {
    content = (
      <p className={styles.error} role="alert">
        Não foi possível abrir o Brainstorm. {text.message}
      </p>
    )
  } else if (text.status === 'ok') {
    content =
      !text.doc || docWordCount(text.doc) === 0 ? (
        <p className={styles.note}>O Brainstorm deste livro ainda está vazio. Para escrever nele, use “Abrir para editar”.</p>
      ) : (
        // O Brainstorm não tem idioma; para o navegador (lang), vale o primeiro idioma do livro.
        <PanelText doc={text.doc} lang={languages[0]} area={scrollArea} indexPlace={indexOpen ? indexPlace : null} />
      )
  }

  return (
    <section className={className ? `${styles.panel} ${className}` : styles.panel} aria-label="Brainstorm (só leitura)">
      <header className={styles.header}>
        <span className={styles.title}>Brainstorm</span>
        <span className={styles.actions}>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Índice"
            aria-pressed={indexOpen}
            title={indexOpen ? 'Esconder o índice' : 'Índice dos temas e busca'}
            onClick={() => {
              setIndexOpen(!indexOpen)
              writeFlag('brainstormPanelIndex', !indexOpen)
            }}
          >
            <ListIcon size={15} />
          </button>
          <span className={styles.readOnly}>
            <LockIcon size={11} />
            Só leitura
          </span>
          <button
            type="button"
            className={styles.textButton}
            onClick={() => navigate({ name: 'book', folderName, view: 'brainstorm' })}
          >
            Abrir para editar
          </button>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Fechar o Brainstorm"
            title="Fechar o Brainstorm"
            onClick={() => setBrainstormOpen(false)}
          >
            <CloseIcon size={12} />
          </button>
        </span>
      </header>
      <div ref={setIndexPlace} className={styles.index} />
      <div ref={scrollArea} className={styles.scroll}>
        {content}
      </div>
    </section>
  )
}

/**
 * O texto do Brainstorm, só leitura, com a barra de ações na seleção e as marcas
 * "usado no Cap. N" (clicar numa etiqueta abre "Tirar a marca").
 */
function PanelText(props: {
  doc: RichTextDoc
  lang?: string
  area: React.RefObject<HTMLDivElement | null>
  indexPlace: HTMLElement | null
}) {
  const extensions = useBrainstormExtensions()
  const editor = useReadOnlyEditor({
    doc: props.doc,
    label: 'Texto do Brainstorm (só leitura)',
    lang: props.lang,
    extensions
  })
  useBadgesFollowStructure(editor)
  useSaveMarks(editor)
  return (
    <>
      {props.indexPlace && createPortal(<TopicIndex editor={editor} top={0} />, props.indexPlace)}
      <EditorContent editor={editor} className={styles.text} />
      <SelectionActions editor={editor} area={props.area} />
      <ReusedBadgeMenu editor={editor} />
    </>
  )
}

/**
 * Grava o Brainstorm quando o texto do painel muda. Aqui a pessoa não escreve: só
 * as marcas mudam ("Trazer para o manuscrito", "Tirar a marca", Desfazer). A página
 * do Brainstorm nunca está aberta ao mesmo tempo, então não há outro texto para
 * atropelar. Um salvamento de cada vez, na ordem.
 */
function useSaveMarks(editor: Editor) {
  const { folderName } = useOpenBook()
  const showToast = useToast()
  const queue = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    function onUpdate() {
      const doc = editor.getJSON() as RichTextDoc
      queue.current = queue.current.then(async () => {
        const result = await window.inkbound
          .saveBrainstorm(folderName, doc)
          .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
        if (result.status === 'failed') {
          showToast(`Não foi possível gravar a marca no Brainstorm. ${result.message}`, { tone: 'error' })
        }
      })
      trackSave(queue.current) // quem for ler o Brainstorm espera esta gravação (ver open-text.ts)
    }
    editor.on('update', onUpdate)
    return () => {
      editor.off('update', onUpdate)
    }
  }, [editor, folderName, showToast])
}
