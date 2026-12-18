import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { useEditor, useEditorState, type AnyExtension, type Editor } from '@tiptap/react'
import { useEffect, useRef, useState } from 'react'
import type { Language } from '../../../../shared/book'
import { docWordCount, type RichTextDoc } from '../../../../shared/rich-text'
import { useToast } from '../../components/Toast'
import { useOpenBook } from '../book/OpenBookProvider'
import { DOES_NOT_FIT_MESSAGE, EXTENSIONS, fitsSchema, MANUSCRIPT_SCHEMA } from './extensions'
import { afterPendingSaves, registerOpenText, trackSave } from './open-text'
import { useStructure } from './StructureProvider'

// O texto de uma cena num idioma: carregar (useStoredText) e editar e salvar
// (useTextEditor). A folha única (SceneEditor) usa um editor; o modo lado a lado
// (SplitView), um por idioma. O editor com salvamento automático em si
// (useAutosaveEditor) não sabe onde o texto mora: a cena e o Brainstorm do livro
// usam o mesmo, cada um com a sua forma de gravar.
//
// Quando o texto é salvo:
//   - sozinho, 2 s depois da última tecla;
//   - sozinho, no máximo 10 s depois da primeira mudança não salva (para quem digita sem parar);
//   - ao sair do texto (trocar de capítulo, cena ou idioma, ir para outra tela, fechar o livro);
//   - antes de fechar a janela (ver CloseGuard.tsx) e antes de excluir um item;
//   - com Ctrl+S, para quem quiser salvar na hora.

const IDLE_SAVE_MS = 2_000
const MAX_WAIT_MS = 10_000

// Ajuste 10: nas telas com barras presas no alto (a de cima, 48 px, e a de formatação,
// uns 54 px), elas cobrem o começo da área que rola. Quando o cursor sobe e chega a esta
// distância do alto, a folha rola e deixa o cursor um pouco abaixo das barras, em vez de
// ele sumir embaixo delas. Embaixo, fica como antes (o padrão do editor: 0 e 5 px).
const BARS_SPACE = 110
const SCROLL_THRESHOLD = { top: BARS_SPACE, bottom: 0, left: 0, right: 0 }
const SCROLL_MARGIN = { top: BARS_SPACE + 24, bottom: 5, left: 5, right: 5 }

// O que o editor sabe fazer fica em extensions.ts.

// ---------------------------------------------------------------------------
// Carregar
// ---------------------------------------------------------------------------

export type StoredText =
  | { status: 'loading' }
  | { status: 'ok'; doc: RichTextDoc | null }
  | { status: 'failed'; message: string }

/**
 * Lê o texto gravado de uma cena num idioma. Se o texto não puder ser lido (ou não
 * couber no editor), quem usa mostra o erro em vez de um editor vazio (que, salvo,
 * apagaria o texto). Antes, espera os salvamentos em andamento (ex.: o do editor
 * que acabou de sair).
 */
export function useStoredText(language: Language, sceneId: string): StoredText {
  const { folderName } = useOpenBook()
  const [text, setText] = useState<StoredText>({ status: 'loading' })

  useEffect(() => {
    let current = true // ignora a resposta se a pessoa já saiu desta cena
    void afterPendingSaves()
      .then(() => window.inkbound.getSceneText(folderName, language, sceneId))
      .then(
        (result) => {
          if (!current) return
          if (result.status === 'failed') setText({ status: 'failed', message: result.message })
          else if (!fitsSchema(result.doc, MANUSCRIPT_SCHEMA)) setText({ status: 'failed', message: DOES_NOT_FIT_MESSAGE })
          else setText({ status: 'ok', doc: result.doc })
        },
        (error: unknown) => current && setText({ status: 'failed', message: String(error) })
      )
    return () => {
      current = false
    }
  }, [folderName, language, sceneId])

  return text
}

// ---------------------------------------------------------------------------
// Editar e salvar
// ---------------------------------------------------------------------------

export type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'failed'

/** O resultado de gravar um texto (uma cena, o Brainstorm...). */
export type SaveTextResult = { status: 'saved' } | { status: 'failed'; message: string }

interface TextEditorOptions {
  sceneId: string
  language: Language
  /** Texto gravado; null = a cena ainda não tem texto. */
  initialDoc: RichTextDoc | null
  /** Nome do campo de texto para leitores de tela (ex.: "Texto do capítulo"). */
  label: string
  /** Classe CSS do elemento editável. */
  className: string
  /** O que o editor sabe fazer (ex.: com os comentários deste texto, ver useTextComments). */
  extensions?: AnyExtension[]
}

/**
 * Um editor TipTap para o texto de uma cena num idioma, com salvamento automático.
 * Quem usa deve recriar o componente (com "key") ao mudar de cena ou de idioma:
 * ao sair, o componente salva o que estiver pendente.
 */
export function useTextEditor({ sceneId, language, initialDoc, label, className, extensions }: TextEditorOptions) {
  const { folderName } = useOpenBook()
  const structure = useStructure()
  return useAutosaveEditor({
    initialDoc,
    saveDoc: (doc) => window.inkbound.saveSceneText(folderName, language, sceneId, doc),
    onSaved: () => void structure.refresh(), // palavras na árvore e na Visão geral
    lang: language,
    label,
    className,
    extensions,
    barsAbove: true
  })
}

interface AutosaveEditorOptions {
  /** Texto gravado; null = ainda vazio. */
  initialDoc: RichTextDoc | null
  /** Grava o texto onde ele mora (a cena num idioma, o Brainstorm do livro...). */
  saveDoc(doc: RichTextDoc): Promise<SaveTextResult>
  /** Chamado depois de cada salvamento que deu certo. */
  onSaved?(): void
  /** Idioma do texto (atributo lang do HTML). */
  lang: string
  /** Nome do campo de texto para leitores de tela. */
  label: string
  /** Classe CSS do elemento editável. */
  className: string
  /**
   * O que o editor sabe fazer (padrão: o do manuscrito). Fica o mesmo durante a
   * vida do editor. O texto gravado já deve ter sido conferido com ele (fitsSchema).
   */
  extensions?: AnyExtension[]
  /**
   * Se a área que rola tem barras presas no alto, por cima do texto (o manuscrito e o
   * Brainstorm em tela cheia): o cursor para de subir antes de chegar embaixo delas.
   */
  barsAbove?: boolean
}

/**
 * Um editor TipTap com salvamento automático (ver as regras no começo do arquivo).
 * Quem usa deve recriar o componente (com "key") ao mudar de texto: ao sair, o
 * componente salva o que estiver pendente.
 */
export function useAutosaveEditor({
  initialDoc,
  saveDoc,
  onSaved,
  lang,
  label,
  className,
  extensions = EXTENSIONS,
  barsAbove = false
}: AutosaveEditorOptions): {
  editor: Editor
  status: SaveStatus
  words: number
  isEmpty: boolean
} {
  const showToast = useToast()
  // Sempre as versões mais novas de saveDoc e onSaved (elas mudam a cada render).
  const saveDocRef = useRef(saveDoc)
  saveDocRef.current = saveDoc
  const onSavedRef = useRef(onSaved)
  onSavedRef.current = onSaved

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
    extensions,
    content: initialDoc ?? '',
    // Sem atalhos automáticos (ex.: "# " virar título, "*palavra*" virar itálico):
    // nada muda sozinho enquanto se escreve, a não ser o "--" que vira travessão
    // (ver em-dash-extension.ts) e os cinco hífens que viram a linha (ver
    // separator-line.ts), que não dependem destas regras.
    enableInputRules: false,
    enablePasteRules: false,
    editorProps: {
      attributes: { class: className, lang, 'aria-label': label },
      ...(barsAbove ? { scrollThreshold: SCROLL_THRESHOLD, scrollMargin: SCROLL_MARGIN } : {})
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
    // Quem for ler um texto do disco espera este salvamento terminar (ver open-text.ts).
    // Ao sair do texto, isto acontece antes de a tela nova pedir o texto dela.
    trackSave(queue.current)
    return queue.current
  }

  async function saveNow(): Promise<boolean> {
    const doc = pending.current
    if (!doc) return true // nada pendente
    pending.current = null
    setStatus('saving')

    let result: SaveTextResult
    try {
      result = await saveDocRef.current(doc.toJSON() as RichTextDoc)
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
    onSavedRef.current?.()
    return true
  }

  // Ao sair (o componente é recriado a cada cena e idioma), salva o que estiver
  // pendente. "saveRef" aponta sempre para a versão mais nova de save, que é a
  // que o React chama na saída.
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => () => void saveRef.current(), [])

  // Quem precisa salvar este texto de fora daqui (excluir um item, fechar a janela)
  // chama saveOpenText(), que chega até esta função.
  useEffect(() => registerOpenText(() => saveRef.current()), [])

  // Ctrl+S salva (funciona com o foco em qualquer lugar da tela; lado a lado, salva os dois).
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

  return { editor, status, words, isEmpty }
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
