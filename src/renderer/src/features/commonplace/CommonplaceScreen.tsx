import { useEffect, useState } from 'react'
import { FRAGMENT_KINDS, type Fragment } from '../../../../shared/library-data'
import { useLibraryData } from '../library/LibraryDataProvider'
import { EmptyNote } from '../library/LibraryDataScreen'
import { FragmentCapture } from './FragmentCapture'
import { FragmentCard } from './FragmentCard'
import { KIND_PLURALS, type KindFilter } from './kinds'
import styles from './CommonplaceScreen.module.css'

// Mural do Commonplace (design: Commonplace.dc.html): o campo para guardar um
// fragmento, os filtros por tipo e os papéis em colunas, os mais novos primeiro.
// Fica dentro da LibraryDataScreen, que só mostra o mural quando o banco abriu bem.

type ListState =
  | { status: 'loading' }
  | { status: 'ok'; fragments: Fragment[] }
  | { status: 'failed'; message: string }

export function CommonplaceScreen() {
  const { reload } = useLibraryData()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [filter, setFilter] = useState<KindFilter>('all')

  // Lê os fragmentos ao abrir a tela.
  useEffect(() => {
    let current = true // ignora a resposta se a tela já foi fechada
    window.inkbound.listFragments().then(
      (result) => {
        if (!current) return
        setList(
          result.status === 'ok'
            ? { status: 'ok', fragments: result.fragments }
            : { status: 'failed', message: result.message }
        )
      },
      (error: unknown) => current && setList({ status: 'failed', message: String(error) })
    )
    return () => {
      current = false
    }
  }, [])

  // O fragmento novo entra no começo do mural, sem ler a lista de novo.
  function added(fragment: Fragment) {
    setList((previous) =>
      previous.status === 'ok' ? { status: 'ok', fragments: [fragment, ...previous.fragments] } : previous
    )
    // Se o filtro escondesse o fragmento novo, volta para Tudo: guardar e não ver nada confunde.
    if (filter !== 'all' && filter !== fragment.kind) setFilter('all')
    void reload() // atualiza a contagem da sidebar
  }

  const fragments = list.status === 'ok' ? list.fragments : []
  const visible = filter === 'all' ? fragments : fragments.filter((fragment) => fragment.kind === filter)

  return (
    <div className={styles.commonplace}>
      <FragmentCapture onAdded={added} />

      {/* Os filtros só aparecem quando há o que filtrar. */}
      {fragments.length > 0 && (
        <div role="group" aria-label="Filtrar por tipo" className={styles.filters}>
          <FilterButton label="Tudo" active={filter === 'all'} onClick={() => setFilter('all')} />
          {FRAGMENT_KINDS.map((kind) => (
            <FilterButton
              key={kind}
              label={KIND_PLURALS[kind]}
              active={filter === kind}
              onClick={() => setFilter(kind)}
            />
          ))}
        </div>
      )}

      {list.status === 'failed' && (
        <p className={styles.failure} role="alert">
          Não foi possível ler o Commonplace. {list.message}
        </p>
      )}
      {list.status === 'ok' && visible.length === 0 && (
        <EmptyNote>
          {filter === 'all'
            ? 'Ainda não há fragmentos. Escreva o primeiro no campo acima.'
            : `Ainda não há ${KIND_PLURALS[filter].toLowerCase()}.`}
        </EmptyNote>
      )}
      {visible.length > 0 && (
        <div className={styles.wall}>
          {visible.map((fragment) => (
            <FragmentCard key={fragment.id} fragment={fragment} />
          ))}
        </div>
      )}
    </div>
  )
}

function FilterButton({ label, active, onClick }: { label: string; active: boolean; onClick(): void }) {
  return (
    <button type="button" className={styles.filter} aria-pressed={active} onClick={onClick}>
      {label}
    </button>
  )
}
