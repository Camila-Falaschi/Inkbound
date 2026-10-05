import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Fragment, useEffect, useRef, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { SaveSceneTextResult, StructureNode } from '../../../../shared/manuscript'
import { docWordCount, type RichTextDoc } from '../../../../shared/rich-text'
import { AlertIcon, CheckIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { formatNumber, plural } from '../../lib/format'
import { defaultLabel, paperLabel, visiblePath } from '../../lib/structure'
import { useOpenBook } from '../book/OpenBookProvider'
import { EditorToolbar } from './EditorToolbar'
import { LanguageTabs } from './LanguageTabs'
import { registerOpenText } from './open-text'
import { useStructure } from './StructureProvider'
import styles from './SceneEditor.module.css'

// A folha do Manuscrito com o editor de texto (TipTap), para uma cena.
// Quando o capítulo tem uma cena só, ela fica escondida e a página é "do capítulo".
//
// Quando o texto é salvo:
//   - sozinho, 2 s depois da última tecla;
//   - sozinho, no máximo 10 s depois da primeira mudança não salva (para quem digita sem parar);
//   - ao sair do texto (trocar de capítulo ou cena, ir para outra tela, fechar o livro);
//   - antes de fechar a janela (ver CloseGuard.tsx) e antes de excluir um item;
//   - com Ctrl+S, para quem quiser salvar na hora.

const IDLE_SAVE_MS = 2_000
const MAX_WAIT_MS = 10_000

// O que o editor sabe fazer. O StarterKit traz um pacote pronto de extensões;
// aqui ficam só parágrafos, negrito, itálico, sublinhado, quebra de linha
// (Shift+Enter) e desfazer/refazer. O resto fica desligado: um texto colado
// do Word ou do Google Docs mantém só o que está ligado aqui.
const EXTENSIONS = [
  StarterKit.configure({
    blockquote: false,
    bulletList: false,
    code: false,
    codeBlock: false,
    heading: false,
    horizontalRule: false,
    link: false,
    listItem: false,
    listKeymap: false,
    orderedList: false,
    strike: false,
    trailingNode: false
  })
]

type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'failed'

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
  const structure = useStructure()
  const showToast = useToast()

  const scene = path[path.length - 1]!
  const chapter = path.find((node) => node.kind === 'chapter')
  const shown = visiblePath(path)
  const sceneHidden = shown.length < path.length

  // Versão do texto que ainda não foi salva (null = nada pendente).
  // É um documento do ProseMirror, que nunca muda depois de criado:
  // guardar a referência a cada tecla não custa nada.
  const pending = useRef<ProseMirrorNode | null>(null)
  const [status, setStatus] = useState<SaveStatus>('saved')

  // Os dois relógios do salvamento automático (null = parado).
  const idleTimer = useRef<number | null>(null)
  const maxTimer = useRef<number | null>(null)
  // Se o último salvamento falhou: o aviso de erro aparece uma vez, e não a cada nova tentativa.
  const lastSaveFailed = useRef(false)

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: initialDoc ?? '',
    // Sem atalhos automáticos (ex.: "# " virar título, "*palavra*" virar itálico):
    // nada muda sozinho enquanto se escreve.
    enableInputRules: false,
    enablePasteRules: false,
    editorProps: {
      attributes: {
        class: styles.prose ?? '',
        lang: language,
        'aria-label': sceneHidden ? 'Texto do capítulo' : 'Texto da cena'
      }
    },
    onUpdate: ({ editor: current }) => {
      pending.current = current.state.doc
      setStatus('unsaved')
      scheduleSave()
    }
  })

  // A cada mudança, o relógio de 2 s recomeça. O de 10 s só começa na primeira
  // mudança depois de um salvamento, e não recomeça: assim ele é o teto.
  function scheduleSave() {
    if (idleTimer.current !== null) window.clearTimeout(idleTimer.current)
    idleTimer.current = window.setTimeout(() => void saveRef.current(), IDLE_SAVE_MS)
    maxTimer.current ??= window.setTimeout(() => void saveRef.current(), MAX_WAIT_MS)
  }

  function stopTimers() {
    if (idleTimer.current !== null) window.clearTimeout(idleTimer.current)
    if (maxTimer.current !== null) window.clearTimeout(maxTimer.current)
    idleTimer.current = null
    maxTimer.current = null
  }

  // Palavras ao vivo e se a página está vazia. Mudar só o cursor não muda o
  // documento: a contagem vem do cache (ver wordsOf).
  const { words, isEmpty } = useEditorState({
    editor,
    selector: (snapshot) => ({ words: wordsOf(snapshot.editor.state.doc), isEmpty: snapshot.editor.isEmpty })
  })

  // Um salvamento de cada vez, na ordem: assim uma versão antiga nunca
  // é gravada por cima de uma mais nova.
  const queue = useRef<Promise<boolean>>(Promise.resolve(true))

  /** Salva o que estiver pendente. Devolve false se não foi possível salvar. */
  function save(): Promise<boolean> {
    stopTimers() // este salvamento já leva tudo o que foi digitado até agora
    queue.current = queue.current.then(saveNow)
    return queue.current
  }

  async function saveNow(): Promise<boolean> {
    const doc = pending.current
    if (!doc) return true // nada pendente
    pending.current = null
    setStatus('saving')

    let result: SaveSceneTextResult
    try {
      result = await window.inkbound.saveSceneText(folderName, language, scene.id, doc.toJSON() as RichTextDoc)
    } catch (error) {
      result = { status: 'failed', message: String(error) }
    }

    if (result.status === 'failed') {
      // Volta a ficar pendente (se nada mais novo foi digitado enquanto isso):
      // a próxima pausa, o Ctrl+S ou a saída do texto tentam de novo.
      pending.current ??= doc
      setStatus('failed')
      if (!lastSaveFailed.current) {
        showToast(`Não foi possível salvar o texto. ${result.message}`, { tone: 'error' })
      }
      lastSaveFailed.current = true
      return false
    }
    lastSaveFailed.current = false
    setStatus(pending.current ? 'unsaved' : 'saved')
    void structure.refresh() // palavras na árvore e na Visão geral
    return true
  }

  // O componente é recriado para cada cena (key = id da cena). Ao sair dele,
  // salva o que estiver pendente. "saveRef" aponta sempre para a versão mais
  // nova de save, que é a que o React chama na saída.
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => () => void saveRef.current(), [])

  // Quem precisa salvar este texto de fora daqui (excluir um item, fechar a janela)
  // chama saveOpenText(), que chega até esta função.
  useEffect(() => registerOpenText(() => saveRef.current()), [])

  // Ctrl+S salva (funciona com o foco em qualquer lugar da tela).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey && !event.shiftKey && !event.altKey && event.code === 'KeyS') {
        event.preventDefault()
        void saveRef.current()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className={styles.screen}>
      <div className={styles.topBar}>
        {/* Onde a pessoa está, como no design: "Parte I / Capítulo 1 / Cena 1" (sem a cena escondida). */}
        <nav aria-label="Você está em" className={styles.breadcrumb}>
          {shown.map((node, index) => (
            <Fragment key={node.id}>
              {index > 0 && <span aria-hidden="true">/</span>}
              <span className={index === shown.length - 1 ? styles.here : undefined}>{defaultLabel(node)}</span>
            </Fragment>
          ))}
        </nav>
        <LanguageTabs />
        <div className={styles.meta}>
          <span>
            {formatNumber(words)} {plural(words, 'palavra', 'palavras')}
          </span>
          <SaveStatusLabel status={status} />
        </div>
      </div>

      <div className={styles.toolbarRow}>
        <EditorToolbar editor={editor} />
      </div>

      <div className={styles.paperArea}>
        <article className={styles.paper}>
          {/* Os rótulos da folha seguem o idioma do texto: "CAPÍTULO 1" ou "CHAPTER 1". */}
          {chapter && <div className={styles.chapterLabel}>{paperLabel(chapter, language).toUpperCase()}</div>}
          {chapter?.title && <h1 className={styles.chapterTitle}>{chapter.title}</h1>}
          {!sceneHidden && (
            <p className={styles.sceneTitle}>
              {scene.title ? `${paperLabel(scene, language)} · ${scene.title}` : paperLabel(scene, language)}
            </p>
          )}
          <div className={styles.body}>
            {isEmpty && (
              <p className={styles.emptyHint} aria-hidden="true">
                Comece a escrever aqui.
              </p>
            )}
            <EditorContent editor={editor} className={styles.content} />
          </div>
        </article>
      </div>
    </div>
  )
}

// Situação do salvamento, no topo à direita (como o "Saved" do design).
function SaveStatusLabel({ status }: { status: SaveStatus }) {
  let content: React.ReactNode
  if (status === 'saved') {
    content = (
      <>
        <span className={styles.savedIcon}>
          <CheckIcon size={13} />
        </span>
        Salvo
      </>
    )
  } else if (status === 'saving') {
    content = 'Salvando…'
  } else if (status === 'unsaved') {
    content = 'Alterações não salvas'
  } else {
    content = (
      <>
        <AlertIcon size={13} />
        Não foi possível salvar
      </>
    )
  }
  return (
    <span
      role="status"
      className={styles.status}
      data-status={status}
      title={status === 'saved' ? undefined : 'Ctrl+S salva agora'}
    >
      {content}
    </span>
  )
}

// Contagem de palavras guardada por documento. Como um documento do ProseMirror
// nunca muda, a mesma versão do texto não precisa ser contada duas vezes.
const wordCache = new WeakMap<ProseMirrorNode, number>()

function wordsOf(doc: ProseMirrorNode): number {
  let words = wordCache.get(doc)
  if (words === undefined) {
    words = docWordCount(doc.toJSON() as RichTextDoc)
    wordCache.set(doc, words)
  }
  return words
}
