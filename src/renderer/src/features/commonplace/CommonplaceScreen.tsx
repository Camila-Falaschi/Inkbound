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
import styles from './CommonplaceScreen.module.css'

// Mural do Commonplace (design: Commonplace.dc.html): o campo para guardar um
// fragmento, os filtros por tipo e os papéis em grade, os mais novos primeiro.
// Fica dentro da LibraryDataScreen, que só mostra o mural quando o banco abriu bem.
//
// Dois filtros que se somam: o tipo (os botões em cima do mural) e o humor (a fileira
// HUMORES logo abaixo; até o V3 ficava na sidebar). Os dois vêm da rota (ver filters.ts);
// mudar um filtro troca a rota sem criar um passo no Alt+←.

export function CommonplaceScreen({ filters }: { filters: CommonplaceFilters }) {
  const { state, reload } = useLibraryData()
  const { navigate, replace } = useNavigation()
  const showToast = useToast()
  const { list, load, change } = useFragments()

  function setKind(kind: FragmentKind | null) {
    replace(wallRoute({ ...filters, kind }))
  }

  // Clicar num humor filtra por ele; clicar de novo no humor escolhido tira o filtro.
  function toggleMood(mood: string) {
    replace(wallRoute({ ...filters, mood: mood === filters.mood ? null : mood }))
  }

  // Os humores em uso, os mais usados primeiro, com quantos fragmentos têm cada um.
  // Se o humor escolhido não está mais em uso, ele continua na fileira para poder sair dele.
  const moods = state.status === 'ok' ? state.counts.moods : []
  const moodChips =
    filters.mood && !moods.some(({ name }) => name === filters.mood)
      ? [...moods, { name: filters.mood, count: 0 }]
      : moods

  // Se um filtro esconderia o fragmento, sai dele: guardar e não ver nada confunde.
  function keepVisible(fragment: Fragment) {
    const kind = filters.kind === fragment.kind ? filters.kind : null
    const mood = filters.mood && fragment.moods.includes(filters.mood) ? filters.mood : null
    if (kind !== filters.kind || mood !== filters.mood) replace(wallRoute({ kind, mood }))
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

      {/* Os humores (só quando há fragmentos com humor). */}
      {fragments.length > 0 && moodChips.length > 0 && (
        <div role="group" aria-label="Filtrar por humor" className={styles.moods}>
          <span className={styles.moodsLabel}>Humores</span>
          {moodChips.map(({ name, count }) => (
            <button
              key={name}
              type="button"
              className={styles.mood}
              aria-pressed={name === filters.mood}
              onClick={() => toggleMood(name)}
            >
              {name}
              {count > 0 && <span className={styles.moodCount}>{count}</span>}
            </button>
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
        <div className={styles.wall}>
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

// O aviso de mural vazio, de acordo com os filtros.
function emptyMessage(total: number, { kind, mood }: CommonplaceFilters): string {
  if (total === 0) return 'Ainda não há fragmentos. Escreva o primeiro no campo acima.'
  const kinds = kind ? KIND_PLURALS[kind].toLowerCase() : null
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
