import { useCallback, useEffect, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { ItemKind, StructureNode, TrashEntry } from '../../../../shared/manuscript'
import type { TrashedRecord } from '../../../../shared/trash'
import { Button } from '../../components/Button'
import { useToast } from '../../components/Toast'
import { formatRelativeDateTime } from '../../lib/format'
import { defaultLabel, findPath, trashMessage } from '../../lib/structure'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { useStructure } from './StructureProvider'
import {
  deletedWord,
  filterTrash,
  recordDetail,
  recordTitle,
  TRASH_FILTERS,
  trashLines,
  type TrashFilter
} from './trash-list'
import styles from './TrashScreen.module.css'

// Lixeira do livro: tudo o que foi excluído, para ver e restaurar. O design não tem esta
// tela; ela segue o estilo das outras telas do livro.
// Uma lista só, a exclusão mais recente primeiro, com filtros por tipo (D1): partes,
// capítulos e cenas (restaurar devolve o item ao lugar de onde saiu, com o que estava
// dentro) e também personagens, lugares, eventos, notas e comentários (do idioma
// escolhido). Nada é apagado para sempre.

type ListState =
  | { status: 'loading' }
  | { status: 'ok'; entries: TrashEntry[]; records: TrashedRecord[] }
  | { status: 'failed'; message: string }

const KIND_NAMES: Record<ItemKind, string> = { part: 'Parte', chapter: 'Capítulo', scene: 'Cena' }
// Concordância: "Excluída" (parte, cena) / "Excluído" (capítulo).
const DELETED: Record<ItemKind, string> = { part: 'Excluída', chapter: 'Excluído', scene: 'Excluída' }

export function TrashScreen() {
  const { folderName, state: bookState } = useOpenBook()
  const structure = useStructure()
  const { language, languages } = structure
  const showToast = useToast()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [filter, setFilter] = useState<TrashFilter | null>(null)
  // Muda a cada restauração de personagem, lugar etc. (eles não mexem na árvore).
  const [version, setVersion] = useState(0)

  // Lê a lixeira ao abrir a tela e de novo a cada mudança na árvore (restaurar aqui,
  // excluir pela árvore com a tela aberta, trocar de idioma) ou restauração.
  useEffect(() => {
    if (!language) return
    let current = true // ignora uma resposta antiga, se outra leitura já começou
    Promise.all([window.inkbound.listTrash(folderName, language), window.inkbound.listTrashedRecords(folderName, language)]).then(
      ([items, records]) => {
        if (!current) return
        if (items.status === 'failed') setList({ status: 'failed', message: items.message })
        else if (records.status === 'failed') setList({ status: 'failed', message: records.message })
        else setList({ status: 'ok', entries: items.entries, records: records.records })
      },
      (error: unknown) => current && setList({ status: 'failed', message: String(error) })
    )
    return () => {
      current = false
    }
  }, [folderName, language, structure.state, version])

  async function restore(entry: TrashEntry) {
    setRestoringId(entry.id)
    await structure.restore(entry.id, entry.deletedAt, entry.title || `${KIND_NAMES[entry.kind]} sem título`)
    setRestoringId(null)
  }

  const restoreRecord = useCallback(
    async (record: TrashedRecord) => {
      setRestoringId(record.id)
      const result = await window.inkbound
        .restoreTrashedRecord(folderName, record.kind, record.id, record.deletedAt)
        .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      setRestoringId(null)
      if (result.status === 'failed') {
        showToast(`Não foi possível restaurar. ${result.message}`, { tone: 'error' })
        return
      }
      showToast(`“${recordTitle(record)}” voltou.`)
      setVersion((value) => value + 1)
    },
    [folderName, showToast]
  )

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />
  const nodes = structure.state.status === 'ok' ? structure.state.nodes : []
  const lines = list.status === 'ok' ? trashLines(list.entries, list.records) : []
  const shown = filterTrash(lines, filter)

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Lixeira</h1>
        <p className={styles.intro}>
          Tudo o que foi excluído deste livro. Restaurar devolve o item ao lugar de onde saiu, com o que estava dentro.
        </p>
      </header>

      {lines.length > 0 && (
        <div role="group" aria-label="Mostrar" className={styles.filters}>
          <button type="button" className={styles.filter} aria-pressed={filter === null} onClick={() => setFilter(null)}>
            Tudo {lines.length}
          </button>
          {TRASH_FILTERS.map((option) => (
            <button
              key={option.filter}
              type="button"
              className={styles.filter}
              aria-pressed={filter === option.filter}
              // Clicar de novo no escolhido volta a mostrar tudo.
              onClick={() => setFilter(filter === option.filter ? null : option.filter)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {list.status === 'failed' && <p className={styles.error}>Não foi possível ler a lixeira. {list.message}</p>}
      {list.status === 'ok' && lines.length === 0 && <p className={styles.empty}>A lixeira está vazia.</p>}
      {list.status === 'ok' && lines.length > 0 && shown.length === 0 && (
        <p className={styles.empty}>Nada deste tipo na lixeira.</p>
      )}
      {shown.length > 0 && (
        <ul className={styles.list}>
          {shown.map((line) =>
            line.type === 'item' ? (
              <TrashRow
                key={`${line.entry.id}:${line.entry.deletedAt}`}
                entry={line.entry}
                nodes={nodes}
                languages={languages}
                restoring={restoringId === line.entry.id}
                onRestore={() => void restore(line.entry)}
              />
            ) : (
              <RecordRow
                key={`${line.record.kind}:${line.record.id}`}
                record={line.record}
                restoring={restoringId === line.record.id}
                onRestore={() => void restoreRecord(line.record)}
              />
            )
          )}
        </ul>
      )}
    </div>
  )
}

interface TrashRowProps {
  entry: TrashEntry
  /** A árvore atual, para dizer de onde o item saiu. */
  nodes: StructureNode[]
  languages: Language[]
  restoring: boolean
  onRestore(): void
}

function TrashRow({ entry, nodes, languages, restoring, onRestore }: TrashRowProps) {
  const title = entry.title ? `${KIND_NAMES[entry.kind]} · ${entry.title}` : `${KIND_NAMES[entry.kind]} sem título`
  const place = placeOf(entry, nodes)
  return (
    <li className={styles.row}>
      <div className={styles.rowText}>
        <h2 className={styles.rowTitle}>{title}</h2>
        <p className={styles.meta}>
          {DELETED[entry.kind]} {formatRelativeDateTime(entry.deletedAt)}
          {place && ` · ${place}`}
        </p>
        {/* A mesma frase da confirmação de exclusão: "Ele tem 2 cenas e 5.230 palavras." */}
        <p className={styles.summary}>{trashMessage(entry, entry.summary, languages) ?? 'Sem texto.'}</p>
        {entry.snippet && <p className={styles.snippet}>“{entry.snippet}”</p>}
      </div>
      <Button variant="secondary" disabled={restoring} onClick={onRestore}>
        {restoring ? 'Restaurando…' : 'Restaurar'}
      </Button>
    </li>
  )
}

interface RecordRowProps {
  record: TrashedRecord
  restoring: boolean
  onRestore(): void
}

/** Um personagem, lugar, evento, nota ou comentário na lixeira. */
function RecordRow({ record, restoring, onRestore }: RecordRowProps) {
  const detail = recordDetail(record)
  return (
    <li className={styles.row}>
      <div className={styles.rowText}>
        <h2 className={styles.rowTitle}>{recordTitle(record)}</h2>
        <p className={styles.meta}>
          {deletedWord(record)} {formatRelativeDateTime(record.deletedAt)}
        </p>
        {detail && <p className={styles.summary}>{detail}</p>}
      </div>
      <Button variant="secondary" disabled={restoring} onClick={onRestore}>
        {restoring ? 'Restaurando…' : 'Restaurar'}
      </Button>
    </li>
  )
}

// De onde o item saiu: "na Parte I · A Partida", "no Capítulo 2 · O Começo".
// Item que estava solto no livro (capítulo ou parte na raiz): nada a dizer.
function placeOf(entry: TrashEntry, nodes: StructureNode[]): string | null {
  if (!entry.parentId) return null
  const parent = findPath(nodes, entry.parentId)?.at(-1)
  if (!parent) return null
  const name = parent.title ? `${defaultLabel(parent)} · ${parent.title}` : defaultLabel(parent)
  return `${parent.kind === 'part' ? 'na' : 'no'} ${name}`
}
