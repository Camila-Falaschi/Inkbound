import { useEffect, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { ItemKind, StructureNode, TrashEntry } from '../../../../shared/manuscript'
import { Button } from '../../components/Button'
import { formatRelativeDateTime } from '../../lib/format'
import { defaultLabel, findPath, trashMessage } from '../../lib/structure'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { useStructure } from './StructureProvider'
import styles from './TrashScreen.module.css'

// Lixeira do livro: partes, capítulos e cenas excluídos, para ver e restaurar.
// O design não tem esta tela; ela segue o estilo das outras telas do livro.
// Uma linha por exclusão (a mais recente primeiro). Restaurar devolve o item ao
// lugar de onde saiu, com o que estava dentro. Nada é apagado para sempre.

type ListState =
  | { status: 'loading' }
  | { status: 'ok'; entries: TrashEntry[] }
  | { status: 'failed'; message: string }

const KIND_NAMES: Record<ItemKind, string> = { part: 'Parte', chapter: 'Capítulo', scene: 'Cena' }
// Concordância: "Excluída" (parte, cena) / "Excluído" (capítulo).
const DELETED: Record<ItemKind, string> = { part: 'Excluída', chapter: 'Excluído', scene: 'Excluída' }

export function TrashScreen() {
  const { folderName, state: bookState } = useOpenBook()
  const structure = useStructure()
  const { language, languages } = structure
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [restoringId, setRestoringId] = useState<string | null>(null)

  // Lê a lixeira ao abrir a tela e de novo a cada mudança na árvore: restaurar
  // aqui, excluir pela árvore com a tela aberta, trocar de idioma.
  useEffect(() => {
    if (!language) return
    let current = true // ignora uma resposta antiga, se outra leitura já começou
    window.inkbound.listTrash(folderName, language).then(
      (result) => {
        if (!current) return
        setList(
          result.status === 'ok'
            ? { status: 'ok', entries: result.entries }
            : { status: 'failed', message: result.message }
        )
      },
      (error: unknown) => current && setList({ status: 'failed', message: String(error) })
    )
    return () => {
      current = false
    }
  }, [folderName, language, structure.state])

  async function restore(entry: TrashEntry) {
    setRestoringId(entry.id)
    await structure.restore(entry.id, entry.deletedAt, entry.title || `${KIND_NAMES[entry.kind]} sem título`)
    setRestoringId(null)
  }

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />
  const nodes = structure.state.status === 'ok' ? structure.state.nodes : []

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Lixeira</h1>
        <p className={styles.intro}>
          Partes, capítulos e cenas excluídos deste livro. Restaurar devolve o item ao lugar de onde saiu, com o
          que estava dentro.
        </p>
      </header>

      {list.status === 'failed' && <p className={styles.error}>Não foi possível ler a lixeira. {list.message}</p>}
      {list.status === 'ok' && list.entries.length === 0 && <p className={styles.empty}>A lixeira está vazia.</p>}
      {list.status === 'ok' && list.entries.length > 0 && (
        <ul className={styles.list}>
          {list.entries.map((entry) => (
            <TrashRow
              key={`${entry.id}:${entry.deletedAt}`}
              entry={entry}
              nodes={nodes}
              languages={languages}
              restoring={restoringId === entry.id}
              onRestore={() => void restore(entry)}
            />
          ))}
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

// De onde o item saiu: "na Parte I · A Partida", "no Capítulo 2 · O Começo".
// Item que estava solto no livro (capítulo ou parte na raiz): nada a dizer.
function placeOf(entry: TrashEntry, nodes: StructureNode[]): string | null {
  if (!entry.parentId) return null
  const parent = findPath(nodes, entry.parentId)?.at(-1)
  if (!parent) return null
  const name = parent.title ? `${defaultLabel(parent)} · ${parent.title}` : defaultLabel(parent)
  return `${parent.kind === 'part' ? 'na' : 'no'} ${name}`
}
