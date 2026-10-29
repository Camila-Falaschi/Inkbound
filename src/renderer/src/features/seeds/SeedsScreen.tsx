import { useState } from 'react'
import type { SeedInput } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { PlusIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { useLibraryData } from '../library/LibraryDataProvider'
import { LibraryDataScreen } from '../library/LibraryDataScreen'
import { EMPTY_SEED, SeedForm } from './SeedForm'
import { SeedPaper } from './SeedPaper'
import { useSeeds } from './useSeeds'
import styles from './SeedsScreen.module.css'

// Story Seeds (design: StorySeeds.dc.html): um quadro de quests, com os papéis
// pregados, as que mais puxam primeiro. Não é um kanban: não há colunas nem estados.
// Pregar uma seed nova: pelo botão "Nova seed" ou pelo papel tracejado no fim do
// quadro; o formulário aparece ali mesmo, num papel reto.
export function SeedsScreen() {
  const [creating, setCreating] = useState(false)

  return (
    <LibraryDataScreen
      title="Story Seeds"
      tagline="Pequenas histórias esperando alguém pegar."
      actions={
        // Desligado enquanto o formulário está aberto: um botão principal por vez.
        <Button onClick={() => setCreating(true)} disabled={creating}>
          <span className={styles.buttonContent}>
            <PlusIcon size={15} />
            Nova seed
          </span>
        </Button>
      }
    >
      <SeedBoard creating={creating} onCreatingChange={setCreating} />
    </LibraryDataScreen>
  )
}

interface SeedBoardProps {
  /** O formulário de seed nova está aberto. */
  creating: boolean
  onCreatingChange(creating: boolean): void
}

function SeedBoard({ creating, onCreatingChange }: SeedBoardProps) {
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
    onCreatingChange(false)
    // Mostra onde o papel novo ficou (depois que o React desenhar o quadro).
    requestAnimationFrame(() =>
      document.querySelector(`[data-seed-id="${result.seed.id}"]`)?.scrollIntoView({ block: 'nearest' })
    )
    return true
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
          <SeedPaper key={seed.id} seed={seed} />
        ))}
        {creating ? (
          <div className={styles.formSlot}>
            <SeedForm initial={EMPTY_SEED} submitLabel="Pregar" onSave={add} onCancel={() => onCreatingChange(false)} />
          </div>
        ) : (
          <button type="button" className={styles.slip} onClick={() => onCreatingChange(true)}>
            <PlusIcon size={18} />
            {seeds.length === 0 ? 'Pregar a primeira seed' : 'Pregar uma seed nova'}
          </button>
        )}
      </div>
    </div>
  )
}
