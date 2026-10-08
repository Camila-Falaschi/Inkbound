import { useCallback, useEffect, useState } from 'react'
import { FRAGMENT_KINDS, type Fragment, type FragmentInput } from '../../../../shared/library-data'
import { CloseIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useLibraryData } from '../library/LibraryDataProvider'
import { EmptyNote } from '../library/LibraryDataScreen'
import { FragmentCapture } from './FragmentCapture'
import { FragmentCard } from './FragmentCard'
import { KIND_PLURALS, type KindFilter } from './kinds'
import styles from './CommonplaceScreen.module.css'

// Mural do Commonplace (design: Commonplace.dc.html): o campo para guardar um
// fragmento, os filtros por tipo e os papéis em grade, os mais novos primeiro.
// Fica dentro da LibraryDataScreen, que só mostra o mural quando o banco abriu bem.
//
// Dois filtros que se somam: o tipo (os botões em cima do mural, guardados aqui) e
// o humor (escolhido na seção HUMORES da sidebar, que fica na rota da tela).

type ListState =
  | { status: 'loading' }
  | { status: 'ok'; fragments: Fragment[] }
  | { status: 'failed'; message: string }

/** mood: o humor do filtro (vem da rota), ou null para todos. */
export function CommonplaceScreen({ mood }: { mood: string | null }) {
  const { reload } = useLibraryData()
  const { navigate } = useNavigation()
  const showToast = useToast()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [filter, setFilter] = useState<KindFilter>('all')

  // Lê os fragmentos do banco: ao abrir a tela e depois de um Desfazer.
  const loadList = useCallback(async () => {
    const result = await window.inkbound
      .listFragments()
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    setList(
      result.status === 'ok'
        ? { status: 'ok', fragments: result.fragments }
        : { status: 'failed', message: result.message }
    )
  }, [])

  useEffect(() => {
    void loadList()
  }, [loadList])

  // Muda a lista que está na tela, sem ler o banco de novo.
  function changeList(change: (fragments: Fragment[]) => Fragment[]) {
    setList((previous) =>
      previous.status === 'ok' ? { status: 'ok', fragments: change(previous.fragments) } : previous
    )
  }

  // Se um filtro esconderia o fragmento, sai dele: guardar e não ver nada confunde.
  function keepVisible(fragment: Fragment) {
    if (filter !== 'all' && filter !== fragment.kind) setFilter('all')
    if (mood && !fragment.moods.includes(mood)) clearMood()
  }

  function clearMood() {
    navigate({ name: 'commonplace' })
  }

  // O fragmento novo entra no começo do mural.
  function added(fragment: Fragment) {
    changeList((fragments) => [fragment, ...fragments])
    keepVisible(fragment)
    void reload() // atualiza a contagem da sidebar
  }

  async function edit(id: string, input: FragmentInput): Promise<boolean> {
    const result = await window.inkbound
      .editFragment(id, input)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível salvar. ${result.message}`, { tone: 'error' })
      return false
    }
    const saved = result.fragment
    changeList((fragments) => fragments.map((fragment) => (fragment.id === saved.id ? saved : fragment)))
    keepVisible(saved)
    void reload() // os humores podem ter mudado (sugestões e contagens)
    return true
  }

  // Excluir não pergunta: o fragmento vai para a lixeira e o aviso oferece Desfazer.
  async function trash(fragment: Fragment) {
    const result = await window.inkbound
      .trashFragment(fragment.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir. ${result.message}`, { tone: 'error' })
      return
    }
    changeList((fragments) => fragments.filter((item) => item.id !== fragment.id))
    void reload()
    showToast('Fragmento na lixeira.', {
      action: { label: 'Desfazer', onClick: () => void restore(fragment.id, result.deletedAt) }
    })
  }

  // O Desfazer pode ser clicado depois de sair do Commonplace (o aviso continua na tela).
  // Lê a lista de novo: o fragmento volta ao lugar dele, pela data de criação.
  async function restore(id: string, deletedAt: string) {
    const result = await window.inkbound
      .restoreFragment(id, deletedAt)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível desfazer. ${result.message}`, { tone: 'error' })
      return
    }
    await loadList()
    void reload()
    showToast('O fragmento voltou para o mural.')
  }

  const fragments = list.status === 'ok' ? list.fragments : []
  const shows = (fragment: Fragment) =>
    (filter === 'all' || fragment.kind === filter) && (mood === null || fragment.moods.includes(mood))
  const visibleCount = fragments.filter(shows).length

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
          {mood && (
            <span className={styles.moodFilter}>
              Humor: {mood}
              <button
                type="button"
                className={styles.moodClear}
                aria-label="Tirar o filtro de humor"
                onClick={clearMood}
              >
                <CloseIcon />
              </button>
            </span>
          )}
        </div>
      )}

      {list.status === 'failed' && (
        <p className={styles.failure} role="alert">
          Não foi possível ler o Commonplace. {list.message}
        </p>
      )}
      {list.status === 'ok' && visibleCount === 0 && (
        <EmptyNote>{emptyMessage(fragments.length, filter, mood)}</EmptyNote>
      )}
      {/* Os cartões fora do filtro ficam só escondidos: uma edição aberta não se perde. */}
      {fragments.length > 0 && (
        <div className={styles.wall}>
          {fragments.map((fragment) => (
            <FragmentCard
              key={fragment.id}
              fragment={fragment}
              hidden={!shows(fragment)}
              onEdit={(input) => edit(fragment.id, input)}
              onTrash={() => void trash(fragment)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// O aviso de mural vazio, de acordo com os filtros.
function emptyMessage(total: number, filter: KindFilter, mood: string | null): string {
  if (total === 0) return 'Ainda não há fragmentos. Escreva o primeiro no campo acima.'
  const kinds = filter === 'all' ? null : KIND_PLURALS[filter].toLowerCase()
  if (mood) return `Nenhum fragmento com o humor “${mood}”${kinds ? ` entre as ${kinds}` : ''}.`
  return kinds ? `Ainda não há ${kinds}.` : 'Ainda não há fragmentos.'
}

function FilterButton({ label, active, onClick }: { label: string; active: boolean; onClick(): void }) {
  return (
    <button type="button" className={styles.filter} aria-pressed={active} onClick={onClick}>
      {label}
    </button>
  )
}
