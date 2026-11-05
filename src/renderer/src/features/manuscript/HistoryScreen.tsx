import { useEffect, useMemo, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { SceneHistory, StructureNode, VersionInfo } from '../../../../shared/manuscript'
import { docParagraphs, type RichTextDoc } from '../../../../shared/rich-text'
import { Button } from '../../components/Button'
import { useToast } from '../../components/Toast'
import { formatNumber, formatRelativeDateTime, LANGUAGE_NAMES, plural } from '../../lib/format'
import { compareParagraphs, type Comparison } from '../../lib/diff'
import { defaultLabel, findPath, visiblePath } from '../../lib/structure'
import { useNavigation } from '../../navigation/NavigationProvider'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { afterPendingSaves } from './open-text'
import { useStructure } from './StructureProvider'
import { PaperHeading, paperClass, ReadOnlyText } from './TextParts'
import { DiffLegend, VersionDiff, type DiffLayout } from './VersionDiff'
import styles from './HistoryScreen.module.css'

// Histórico de versões do texto de uma cena (design: VersionHistory.dc.html).
// À esquerda, a lista: o texto atual e as versões guardadas (sozinhas a cada hora
// de escrita, com nome, ou antes de restaurar). À direita, a versão escolhida na
// folha, só para leitura, com "Restaurar esta versão".
// Com uma versão escolhida, "Comparar com" mostra a diferença para outra versão
// (o que entrou e o que saiu), em linha ou lado a lado. A comparação vai sempre
// da versão mais antiga para a mais nova.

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
  const [compareWith, setCompareWith] = useState<Selection | null>(null) // null = não comparar
  const [layout, setLayout] = useState<DiffLayout>('inline')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  // A lista de versões (de novo ao trocar de idioma e depois de guardar uma versão).
  // Espera antes o salvamento do editor que acabou de sair: ele pode criar uma versão.
  useEffect(() => {
    if (!language) return
    let current = true
    void afterPendingSaves()
      .then(() => window.inkbound.getSceneHistory(folderName, language, sceneId))
      .then(
        (result) => {
          if (!current) return
          setHistory(
            result.status === 'ok'
              ? { status: 'ok', value: result.history }
              : { status: 'failed', message: result.message }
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
  // Escolher outra versão desliga a comparação (a outra ponta podia ser ela mesma).
  useEffect(() => setCompareWith(null), [selection, language])

  // Os textos: o da versão escolhida e, comparando, o da outra versão.
  const preview = useVersionText(language, sceneId, selection)
  const other = useVersionText(language, sceneId, compareWith)

  // A comparação vai sempre da versão mais antiga para a mais nova ("Atual" é a mais nova).
  const comparison = useMemo(() => {
    if (compareWith === null || preview?.status !== 'ok' || other?.status !== 'ok') return null
    const list = history.status === 'ok' ? history.value.versions : []
    const timeOf = (item: Selection) =>
      item === 'current' ? Infinity : Date.parse(list.find((version) => version.id === item)?.createdAt ?? '')
    const selectedIsOlder = timeOf(selection) <= timeOf(compareWith)
    const olderDoc = selectedIsOlder ? preview.value : other.value
    const newerDoc = selectedIsOlder ? other.value : preview.value
    return {
      older: selectedIsOlder ? selection : compareWith,
      newer: selectedIsOlder ? compareWith : selection,
      result: compareParagraphs(olderDoc ? docParagraphs(olderDoc) : [], newerDoc ? docParagraphs(newerDoc) : [])
    }
  }, [compareWith, preview, other, history, selection])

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

  // "Atual" ou "Hoje, 15:20 · Antes da revisão".
  function itemName(item: Selection): string {
    if (item === 'current') return 'Atual'
    const version = versions.find((candidate) => candidate.id === item)
    return version ? `${capitalize(formatRelativeDateTime(version.createdAt))} · ${versionLabel(version)}` : ''
  }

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
            <span className={styles.previewTitle}>
              {comparison
                ? `${itemName(comparison.older)} → ${itemName(comparison.newer)}`
                : selection === 'current'
                  ? 'Texto atual'
                  : itemName(selection)}
            </span>
            {selectedVersion && (
              <Button disabled={busy} onClick={() => void restore(selectedVersion)}>
                {busy ? 'Restaurando…' : 'Restaurar esta versão'}
              </Button>
            )}
          </div>

          {/* Linha da comparação: com quem comparar e, comparando, o resumo e o layout. */}
          {selectedVersion && (
            <div className={styles.compareBar}>
              <label className={styles.compareLabel}>
                Comparar com
                <select
                  className={styles.select}
                  value={compareWith === null ? '' : String(compareWith)}
                  onChange={(event) => setCompareWith(parseSelection(event.target.value))}
                >
                  <option value="">não comparar</option>
                  <option value="current">Atual</option>
                  {versions
                    .filter((version) => version.id !== selection)
                    .map((version) => (
                      <option key={version.id} value={version.id}>
                        {itemName(version.id)}
                      </option>
                    ))}
                </select>
              </label>
              {comparison && (
                <>
                  <span>{summaryOf(comparison.result)}</span>
                  <DiffLegend />
                  <div role="group" aria-label="Como mostrar a comparação" className={styles.layoutTabs}>
                    <button type="button" aria-pressed={layout === 'inline'} onClick={() => setLayout('inline')}>
                      Em linha
                    </button>
                    <button type="button" aria-pressed={layout === 'side'} onClick={() => setLayout('side')}>
                      Lado a lado
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          <article
            className={`${paperClass} ${styles.paper} ${comparison && layout === 'side' ? styles.paperWide : ''}`}
          >
            {path && language && <PaperHeading path={path} language={language} />}
            {compareWith !== null ? (
              <>
                {other?.status === 'failed' && <p className={styles.error}>{other.message}</p>}
                {comparison && (
                  <VersionDiff
                    comparison={comparison.result}
                    layout={layout}
                    labels={[itemName(comparison.older), itemName(comparison.newer)]}
                  />
                )}
              </>
            ) : (
              <>
                {preview?.status === 'failed' && <p className={styles.error}>{preview.message}</p>}
                {preview?.status === 'ok' && <VersionText key={String(selection)} doc={preview.value} />}
              </>
            )}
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
function VersionText({ doc }: { doc: RichTextDoc | null }) {
  if (!doc) return <p className={styles.note}>Este texto ainda está vazio.</p>
  return <ReadOnlyText doc={doc} label="Texto da versão (só leitura)" className={styles.readOnly} />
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

// "+148 palavras · 3 parágrafos mudaram"
function summaryOf(comparison: Comparison): string {
  const { wordsDelta, changedParagraphs } = comparison
  if (changedParagraphs === 0) return 'Nenhuma diferença no texto.'
  const amount = Math.abs(wordsDelta)
  const sign = wordsDelta > 0 ? '+' : wordsDelta < 0 ? '−' : '±'
  const paragraphs = plural(changedParagraphs, 'parágrafo mudou', 'parágrafos mudaram')
  return `${sign}${formatNumber(amount)} ${plural(amount, 'palavra', 'palavras')} · ${changedParagraphs} ${paragraphs}`
}

// O valor do seletor "Comparar com": '' = não comparar; 'current' = Atual; um número = versão.
function parseSelection(value: string): Selection | null {
  if (value === '') return null
  if (value === 'current') return 'current'
  return Number(value)
}

const words = (count: number) => `${formatNumber(count)} ${plural(count, 'palavra', 'palavras')}`
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * O texto de um item da lista (o atual ou uma versão), lido do livro.
 * Com "selection" null, não lê nada (devolve null).
 */
function useVersionText(
  language: Language | null,
  sceneId: string,
  selection: Selection | null
): Loaded<RichTextDoc | null> | null {
  const { folderName } = useOpenBook()
  const [text, setText] = useState<Loaded<RichTextDoc | null>>({ status: 'loading' })

  useEffect(() => {
    if (!language || selection === null) return
    let current = true
    setText({ status: 'loading' })
    // O texto atual pode ter acabado de ser salvo pelo editor que saiu: espera antes.
    async function read(language: Language, selection: Selection) {
      await afterPendingSaves()
      return selection === 'current'
        ? window.inkbound.getSceneText(folderName, language, sceneId)
        : window.inkbound.getSceneVersion(folderName, language, sceneId, selection)
    }
    void read(language, selection).then(
      (result) => {
        if (!current) return
        setText(result.status === 'ok' ? { status: 'ok', value: result.doc } : { status: 'failed', message: result.message })
      },
      (error: unknown) => current && setText({ status: 'failed', message: String(error) })
    )
    return () => {
      current = false
    }
  }, [folderName, language, sceneId, selection])

  return selection === null ? null : text
}
