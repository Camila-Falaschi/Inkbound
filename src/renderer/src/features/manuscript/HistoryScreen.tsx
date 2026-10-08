import { useEditor, EditorContent } from '@tiptap/react'
import { useEffect, useState } from 'react'
import type { SceneHistory, StructureNode, VersionInfo } from '../../../../shared/manuscript'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { Button } from '../../components/Button'
import { useToast } from '../../components/Toast'
import { formatNumber, formatRelativeDateTime, LANGUAGE_NAMES, plural } from '../../lib/format'
import { defaultLabel, findPath, visiblePath } from '../../lib/structure'
import { useNavigation } from '../../navigation/NavigationProvider'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { useStructure } from './StructureProvider'
import { PaperHeading, paperClass, proseClass } from './TextParts'
import { EXTENSIONS } from './useSceneText'
import styles from './HistoryScreen.module.css'

// Histórico de versões do texto de uma cena (design: VersionHistory.dc.html).
// À esquerda, a lista: o texto atual e as versões guardadas (sozinhas a cada hora
// de escrita, com nome, ou antes de restaurar). À direita, a versão escolhida na
// folha, só para leitura, com "Restaurar esta versão".
// A comparação entre duas versões (o que entrou e o que saiu) é o passo 14b.

type Loaded<T> = { status: 'loading' } | { status: 'ok'; value: T } | { status: 'failed'; message: string }

/** Qual item da lista está escolhido: o texto atual ou uma versão (pelo id). */
type Selection = 'current' | number

export function HistoryScreen({ sceneId }: { sceneId: string }) {
  const { folderName, state: bookState } = useOpenBook()
  const structure = useStructure()
  const { navigate } = useNavigation()
  const showToast = useToast()
  const { language, languages } = structure

  const [history, setHistory] = useState<Loaded<SceneHistory>>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0) // muda para ler o histórico de novo
  const [selection, setSelection] = useState<Selection>('current')
  const [preview, setPreview] = useState<Loaded<RichTextDoc | null>>({ status: 'loading' })
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  // A lista de versões (de novo ao trocar de idioma e depois de guardar uma versão).
  useEffect(() => {
    if (!language) return
    let current = true
    window.inkbound.getSceneHistory(folderName, language, sceneId).then(
      (result) => {
        if (!current) return
        setHistory(
          result.status === 'ok' ? { status: 'ok', value: result.history } : { status: 'failed', message: result.message }
        )
      },
      (error: unknown) => current && setHistory({ status: 'failed', message: String(error) })
    )
    return () => {
      current = false
    }
  }, [folderName, language, sceneId, reloadKey])

  // Trocar de idioma volta para o texto atual (as versões são de cada idioma).
  useEffect(() => setSelection('current'), [language])

  // O texto da versão escolhida, para a folha.
  useEffect(() => {
    if (!language) return
    let current = true
    setPreview({ status: 'loading' })
    const request =
      selection === 'current'
        ? window.inkbound.getSceneText(folderName, language, sceneId)
        : window.inkbound.getSceneVersion(folderName, language, sceneId, selection)
    request.then(
      (result) => {
        if (!current) return
        setPreview(result.status === 'ok' ? { status: 'ok', value: result.doc } : { status: 'failed', message: result.message })
      },
      (error: unknown) => current && setPreview({ status: 'failed', message: String(error) })
    )
    return () => {
      current = false
    }
  }, [folderName, language, sceneId, selection])

  function backToText() {
    navigate({ name: 'book', folderName, view: 'manuscript', sceneId })
  }

  async function saveName(event: React.FormEvent) {
    event.preventDefault()
    if (!language || busy) return
    setBusy(true)
    const result = await window.inkbound.nameSceneVersion(folderName, language, sceneId, name)
    setBusy(false)
    if (result.status === 'failed') {
      showToast(result.message, { tone: 'error' })
      return
    }
    setName('')
    setReloadKey((key) => key + 1)
    showToast('Versão guardada.')
  }

  async function restore(version: VersionInfo) {
    if (!language || busy) return
    setBusy(true)
    const result = await window.inkbound.restoreSceneVersion(folderName, language, sceneId, version.id)
    setBusy(false)
    if (result.status === 'failed') {
      showToast(`Não foi possível restaurar a versão. ${result.message}`, { tone: 'error' })
      return
    }
    await structure.refresh() // as palavras na árvore e na Visão geral mudam
    showToast(`Versão de ${formatRelativeDateTime(version.createdAt)} restaurada. O texto anterior ficou no histórico.`)
    backToText()
  }

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />
  const nodes = structure.state.status === 'ok' ? structure.state.nodes : []
  const path = findPath(nodes, sceneId)
  if (structure.state.status === 'ok' && !path) {
    return (
      <div className={styles.screen}>
        <p className={styles.note}>Este texto não está mais na estrutura (talvez esteja na Lixeira).</p>
      </div>
    )
  }

  const versions = history.status === 'ok' ? history.value.versions : []
  const selectedVersion = selection === 'current' ? null : (versions.find((version) => version.id === selection) ?? null)

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={backToText}>
          ← Voltar ao texto
        </button>
        <div className={styles.label}>HISTÓRICO DE VERSÕES</div>
        <h1 className={styles.title}>
          {path ? textName(path) : ''}
          {language && languages.length > 1 && <span className={styles.language}> ({LANGUAGE_NAMES[language]})</span>}
        </h1>
      </header>

      <div className={styles.body}>
        <aside className={styles.side}>
          <form className={styles.nameForm} onSubmit={(event) => void saveName(event)}>
            <input
              className={styles.nameInput}
              value={name}
              maxLength={80}
              placeholder="Dar nome à versão atual…"
              aria-label="Nome da versão atual"
              onChange={(event) => setName(event.target.value)}
            />
            <Button variant="secondary" type="submit" disabled={busy || name.trim() === ''}>
              Guardar
            </Button>
          </form>

          {history.status === 'failed' && <p className={styles.error}>Não foi possível ler o histórico. {history.message}</p>}
          {history.status === 'ok' && (
            <ul className={styles.list} aria-label="Versões">
              <li>
                <VersionButton
                  selected={selection === 'current'}
                  title="Atual"
                  detail={history.value.current ? words(history.value.current.wordCount) : 'Ainda sem texto'}
                  onSelect={() => setSelection('current')}
                />
              </li>
              {versions.map((version) => (
                <li key={version.id}>
                  <VersionButton
                    selected={selection === version.id}
                    title={capitalize(formatRelativeDateTime(version.createdAt))}
                    detail={`${versionLabel(version)} · ${words(version.wordCount)}`}
                    onSelect={() => setSelection(version.id)}
                  />
                </li>
              ))}
            </ul>
          )}

          <p className={styles.note}>
            Uma versão é guardada sozinha a cada hora de escrita, e sempre que você der um nome. Restaurar uma versão
            guarda antes o texto atual.
            {history.status === 'ok' && versions.length === 0 && ' Ainda não há versões guardadas deste texto.'}
          </p>
        </aside>

        <section className={styles.previewArea} aria-label="Versão escolhida">
          <div className={styles.previewBar}>
            <span>
              {selectedVersion
                ? `${capitalize(formatRelativeDateTime(selectedVersion.createdAt))} · ${versionLabel(selectedVersion)}`
                : 'Texto atual'}
            </span>
            {selectedVersion && (
              <Button disabled={busy} onClick={() => void restore(selectedVersion)}>
                {busy ? 'Restaurando…' : 'Restaurar esta versão'}
              </Button>
            )}
          </div>
          <article className={`${paperClass} ${styles.paper}`}>
            {path && language && <PaperHeading path={path} language={language} />}
            {preview.status === 'failed' && <p className={styles.error}>{preview.message}</p>}
            {preview.status === 'ok' && <ReadOnlyText key={String(selection)} doc={preview.value} />}
          </article>
        </section>
      </div>
    </div>
  )
}

function VersionButton(props: { selected: boolean; title: string; detail: string; onSelect(): void }) {
  return (
    <button type="button" className={styles.version} aria-pressed={props.selected} onClick={props.onSelect}>
      <span className={styles.versionTitle}>{props.title}</span>
      <span className={styles.versionDetail}>{props.detail}</span>
    </button>
  )
}

// O texto de uma versão, com a mesma formatação do editor, mas sem poder editar.
function ReadOnlyText({ doc }: { doc: RichTextDoc | null }) {
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: doc ?? '',
    editable: false,
    editorProps: { attributes: { class: proseClass, 'aria-label': 'Texto da versão (só leitura)' } }
  })
  if (!doc) return <p className={styles.note}>Este texto ainda está vazio.</p>
  return <EditorContent editor={editor} className={styles.readOnly} />
}

// "Capítulo 2 · O Começo", ou "Capítulo 2 · Cena 3" quando as cenas aparecem.
function textName(path: StructureNode[]): string {
  return visiblePath(path)
    .filter((node) => node.kind !== 'part')
    .map((node) => (node.title ? `${defaultLabel(node)} · ${node.title}` : defaultLabel(node)))
    .join(' · ')
}

// O que a versão é: o nome dado, "Antes de restaurar" ou "Guardada sozinha".
function versionLabel(version: VersionInfo): string {
  if (version.reason === 'named') return version.name
  if (version.reason === 'before-restore') return 'Antes de restaurar'
  return 'Guardada sozinha'
}

const words = (count: number) => `${formatNumber(count)} ${plural(count, 'palavra', 'palavras')}`
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
