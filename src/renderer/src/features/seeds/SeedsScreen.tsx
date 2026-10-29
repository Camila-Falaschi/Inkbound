import { useEffect, useState } from 'react'
import type { Fragment, Seed, SeedFragment, SeedInput } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { PlusIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { fragmentLine } from '../commonplace/fragmentLine'
import { useLibraryData } from '../library/LibraryDataProvider'
import { LibraryDataScreen } from '../library/LibraryDataScreen'
import { EMPTY_SEED, SeedForm } from './SeedForm'
import { SeedPaper } from './SeedPaper'
import { useSeeds } from './useSeeds'
import styles from './SeedsScreen.module.css'

// Story Seeds (design: StorySeeds.dc.html): um quadro de quests, com os papéis
// pregados, as que mais puxam primeiro. Não é um kanban: não há colunas nem estados.
// Pregar uma seed nova: pelo botão "Nova seed" ou pelo papel tracejado no fim do
// quadro; o formulário aparece ali mesmo, num papel reto. Editar e excluir: pelo
// papel selecionado (SeedPaper). Excluir não pergunta: o aviso oferece Desfazer.
//
// "Guardar como seed" (no Commonplace) chega aqui com o id do fragmento na rota: o
// formulário de seed nova abre com a ideia igual ao texto do fragmento, os humores
// dele e ele anexado.

/** O formulário de seed nova: os dados iniciais e o texto dos fragmentos já anexados. */
interface NewSeed {
  input: SeedInput
  attached: SeedFragment[]
}

const EMPTY_NEW_SEED: NewSeed = { input: EMPTY_SEED, attached: [] }

/** fromFragment: o fragmento do "Guardar como seed" (ou null). */
export function SeedsScreen({ fromFragment }: { fromFragment: string | null }) {
  const { replace } = useNavigation()
  const showToast = useToast()
  // null = formulário fechado.
  const [newSeed, setNewSeed] = useState<NewSeed | null>(null)

  // "Guardar como seed": busca o fragmento e abre o formulário a partir dele. Depois
  // tira o pedido da rota, para o formulário não abrir de novo ao voltar ao quadro.
  useEffect(() => {
    if (!fromFragment) return
    let current = true
    void window.inkbound
      .listFragments()
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (!current) return
        const fragment = result.status === 'ok' ? result.fragments.find((item) => item.id === fromFragment) : undefined
        if (fragment) setNewSeed(newSeedFrom(fragment))
        else showToast('Esse fragmento não está mais no Commonplace.', { tone: 'error' })
        replace({ name: 'seeds' })
      })
    return () => {
      current = false
    }
    // Só fromFragment: "replace" muda a cada passo do histórico, e o efeito não pode
    // recomeçar (e ignorar a busca) por causa disso.
  }, [fromFragment])

  return (
    <LibraryDataScreen
      title="Story Seeds"
      tagline="Pequenas histórias esperando alguém pegar."
      actions={
        // Desligado enquanto o formulário está aberto: um botão principal por vez.
        <Button onClick={() => setNewSeed(EMPTY_NEW_SEED)} disabled={newSeed !== null}>
          <span className={styles.buttonContent}>
            <PlusIcon size={15} />
            Nova seed
          </span>
        </Button>
      }
    >
      <SeedBoard newSeed={newSeed} onNewSeedChange={setNewSeed} />
    </LibraryDataScreen>
  )
}

// A seed nova a partir de um fragmento: a ideia é o texto dele (a palavra com o
// significado, a citação com a fonte), com os humores dele e ele anexado.
function newSeedFrom(fragment: Fragment): NewSeed {
  const { id, kind, text, source, meaning } = fragment
  return {
    input: { ...EMPTY_SEED, premise: fragmentLine(fragment), moods: fragment.moods, fragmentIds: [id] },
    attached: [{ id, kind, text, source, meaning }]
  }
}

interface SeedBoardProps {
  /** O formulário de seed nova (null = fechado). */
  newSeed: NewSeed | null
  onNewSeedChange(newSeed: NewSeed | null): void
}

function SeedBoard({ newSeed, onNewSeedChange }: SeedBoardProps) {
  const { reload } = useLibraryData()
  const showToast = useToast()
  const { list, load } = useSeeds()

  async function add(input: SeedInput): Promise<boolean> {
    const result = await window.inkbound
      .addSeed(input)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível pregar a seed. ${result.message}`, { tone: 'error' })
      return false
    }
    // Lê o quadro de novo: a seed nova entra no lugar do pull dela.
    await load()
    void reload() // atualiza a contagem da sidebar e as sugestões de humor
    onNewSeedChange(null)
    // Mostra onde o papel novo ficou (depois que o React desenhar o quadro).
    requestAnimationFrame(() =>
      document.querySelector(`[data-seed-id="${result.seed.id}"]`)?.scrollIntoView({ block: 'nearest' })
    )
    return true
  }

  async function edit(id: string, input: SeedInput): Promise<boolean> {
    const result = await window.inkbound
      .editSeed(id, input)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível salvar. ${result.message}`, { tone: 'error' })
      return false
    }
    await load() // o pull pode ter mudado: o papel vai para o lugar novo
    void reload() // os humores podem ter mudado (sugestões)
    return true
  }

  async function trash(seed: Seed) {
    const result = await window.inkbound
      .trashSeed(seed.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir. ${result.message}`, { tone: 'error' })
      return
    }
    await load()
    void reload()
    showToast('Seed na lixeira.', {
      action: { label: 'Desfazer', onClick: () => void restore(seed.id, result.deletedAt) }
    })
  }

  // O Desfazer pode ser clicado depois de sair do quadro (o aviso continua na tela).
  // Lê o quadro de novo: a seed volta ao lugar do pull dela.
  async function restore(id: string, deletedAt: string) {
    const result = await window.inkbound
      .restoreSeed(id, deletedAt)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível desfazer. ${result.message}`, { tone: 'error' })
      return
    }
    await load()
    void reload()
    showToast('A seed voltou para o quadro.')
  }

  if (list.status === 'loading') return null
  if (list.status === 'failed') {
    return (
      <p className={styles.failure} role="alert">
        Não foi possível ler o quadro. {list.message}
      </p>
    )
  }

  const { seeds } = list
  return (
    <div className={styles.area}>
      {seeds.length > 1 && <p className={styles.sortNote}>Ordenadas pelo pull: as que mais puxam vêm primeiro.</p>}
      <div className={styles.board}>
        {seeds.map((seed) => (
          <SeedPaper
            key={seed.id}
            seed={seed}
            onEdit={(input) => edit(seed.id, input)}
            onTrash={() => void trash(seed)}
          />
        ))}
        {newSeed ? (
          <div className={styles.formSlot}>
            <SeedForm
              initial={newSeed.input}
              attached={newSeed.attached}
              submitLabel="Pregar"
              onSave={add}
              onCancel={() => onNewSeedChange(null)}
            />
          </div>
        ) : (
          <button type="button" className={styles.slip} onClick={() => onNewSeedChange(EMPTY_NEW_SEED)}>
            <PlusIcon size={18} />
            {seeds.length === 0 ? 'Pregar a primeira seed' : 'Pregar uma seed nova'}
          </button>
        )}
      </div>
    </div>
  )
}
