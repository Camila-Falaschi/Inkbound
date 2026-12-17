import { FRAGMENT_KINDS, type Fragment, type FragmentInput, type FragmentKind } from '../../../../shared/library-data'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useLibraryData } from '../library/LibraryDataProvider'
import { EmptyNote } from '../library/LibraryDataScreen'
import { matchesFilters, wallRoute, type CommonplaceFilters } from './filters'
import { FragmentCapture } from './FragmentCapture'
import { FragmentCard } from './FragmentCard'
import { KIND_PLURALS } from './kinds'
import { useFragments } from './useFragments'
import { useMasonryWall } from './useMasonryWall'
import styles from './CommonplaceScreen.module.css'

// Mural do Commonplace (design: Commonplace.dc.html): o campo para guardar um
// fragmento, os filtros por tipo e os papéis em colunas sem buracos, os mais novos
// primeiro (ajuste 17: cada cartão na coluna mais curta; ver useMasonryWall).
// Fica dentro da LibraryDataScreen, que só mostra o mural quando o banco abriu bem.
//
// O filtro é o tipo (os botões em cima do mural); a fileira HUMORES saiu no ajuste 4
// (2026-12-14). Ele vem da rota (ver filters.ts); mudar o filtro troca a rota sem criar
// um passo no Alt+←.

export function CommonplaceScreen({ filters }: { filters: CommonplaceFilters }) {
  const { reload } = useLibraryData()
  const { navigate, replace } = useNavigation()
  const showToast = useToast()
  const { list, load, change } = useFragments()
  const wallRef = useMasonryWall<HTMLDivElement>()

  function setKind(kind: FragmentKind | null) {
    replace(wallRoute({ kind }))
  }

  // Se o filtro esconderia o fragmento, sai dele: guardar e não ver nada confunde.
  function keepVisible(fragment: Fragment) {
    if (filters.kind !== null && filters.kind !== fragment.kind) replace(wallRoute({ kind: null }))
  }

  // O fragmento novo entra no começo do mural.
  function added(fragment: Fragment) {
    change((fragments) => [fragment, ...fragments])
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
    change((fragments) => fragments.map((fragment) => (fragment.id === saved.id ? saved : fragment)))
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
    change((fragments) => fragments.filter((item) => item.id !== fragment.id))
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
    await load()
    void reload()
    showToast('O fragmento voltou para o mural.')
  }

  const fragments = list.status === 'ok' ? list.fragments : []
  const visibleCount = fragments.filter((fragment) => matchesFilters(fragment, filters)).length

  return (
    <div className={styles.commonplace}>
      <FragmentCapture onAdded={added} />

      {/* Os filtros só aparecem quando há o que filtrar. */}
      {fragments.length > 0 && (
        <div role="group" aria-label="Filtrar por tipo" className={styles.filters}>
          <FilterButton label="Tudo" active={filters.kind === null} onClick={() => setKind(null)} />
          {FRAGMENT_KINDS.map((kind) => (
            <FilterButton
              key={kind}
              label={KIND_PLURALS[kind]}
              active={filters.kind === kind}
              onClick={() => setKind(kind)}
            />
          ))}
        </div>
      )}

      {list.status === 'failed' && (
        <p className={styles.failure} role="alert">
          Não foi possível ler o Commonplace. {list.message}
        </p>
      )}
      {list.status === 'ok' && visibleCount === 0 && <EmptyNote>{emptyMessage(fragments.length, filters)}</EmptyNote>}
      {/* Os cartões fora do filtro ficam só escondidos: uma edição aberta não se perde. */}
      {fragments.length > 0 && (
        <div ref={wallRef} className={styles.wall}>
          {fragments.map((fragment) => (
            <FragmentCard
              key={fragment.id}
              fragment={fragment}
              hidden={!matchesFilters(fragment, filters)}
              onEdit={(input) => edit(fragment.id, input)}
              onTrash={() => void trash(fragment)}
              onPinAsSeed={() => navigate({ name: 'seeds', fromFragment: fragment.id })}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// O aviso de mural vazio, de acordo com o filtro.
function emptyMessage(total: number, { kind }: CommonplaceFilters): string {
  if (total === 0) return 'Ainda não há fragmentos. Escreva o primeiro no campo acima.'
  return kind ? `Ainda não há ${KIND_PLURALS[kind].toLowerCase()}.` : 'Ainda não há fragmentos.'
}

function FilterButton({ label, active, onClick }: { label: string; active: boolean; onClick(): void }) {
  return (
    <button type="button" className={styles.filter} aria-pressed={active} onClick={onClick}>
      {label}
    </button>
  )
}
