import { useEffect, useState } from 'react'
import type { Seed, SeedInput } from '../../../../shared/library-data'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ChevronIcon, ChevronLeftIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { formatNumber, plural } from '../../lib/format'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useLibraryData } from '../library/LibraryDataProvider'
import { EmptyNote, LibraryDataScreen } from '../library/LibraryDataScreen'
import { questLongDate, seedName } from './labels'
import { SeedForm } from './SeedForm'
import { SeedNotebook } from './SeedNotebook'
import { useSeeds } from './useSeeds'
import { useTakeQuest } from './useTakeQuest'
import styles from './SeedReadingScreen.module.css'

// A quest aberta (ajuste 3, 2026-12-16): uma tela só dela, para ler com calma, no lugar
// do caderno estreito que ficava ao lado do quadro. Ocupa a janela toda, como a leitura
// do Commonplace: "← Stories Board" no alto, a folha larga no meio (SeedNotebook) e,
// embaixo, a quest anterior e a próxima, na ordem do quadro (a desta visita, embaralhada:
// boardOrder.ts; a lista dá a volta nas pontas). Teclado: ← e → passam de quest; Esc volta ao quadro.
//
// Editar abre o pergaminho (SeedForm) aqui mesmo, no lugar da folha. Excluir volta ao
// quadro, com o Desfazer de sempre (o Desfazer traz a quest de volta e reabre esta tela).
// "Pegue essa quest" cria o livro e abre o Brainstorm dele (useTakeQuest).

export function SeedReadingScreen({ seedId }: { seedId: string }) {
  const { state } = useLibraryData()
  // Banco danificado ou ilegível: a moldura de sempre mostra o problema (e o restaurar).
  if (state.status === 'damaged' || state.status === 'failed') {
    return (
      <LibraryDataScreen title="Stories Board" tagline="Pequenas histórias esperando alguém pegar." ribbon>
        {null}
      </LibraryDataScreen>
    )
  }
  return <Reading seedId={seedId} />
}

function Reading({ seedId }: { seedId: string }) {
  const { navigate, replace } = useNavigation()
  const { reload } = useLibraryData()
  const showToast = useToast()
  const { list, load } = useSeeds()
  const [editing, setEditing] = useState(false)
  // Excluir uma quest com conto pede confirmação (e se ela está indo para a lixeira agora).
  const [confirming, setConfirming] = useState(false)
  const [trashing, setTrashing] = useState(false)

  const seeds = list.status === 'ok' ? list.seeds : []
  const total = seeds.length
  const index = seeds.findIndex((seed) => seed.id === seedId)
  const seed = seeds[index] ?? null
  const takeQuest = useTakeQuest(seed)

  // Volta ao quadro, com o foco no aviso desta quest. (Se o quadro é a tela de baixo no
  // histórico, só volta para ela: ver "replace" em history.ts e o efeito do SeedsScreen.)
  function backToBoard() {
    replace(seed ? { name: 'seeds', seedId: seed.id } : { name: 'seeds' })
  }

  // Anda "step" quests no quadro, dando a volta nas pontas. Troca a rota sem empilhar:
  // assim o Alt+← chega na quest que estava na tela.
  function go(step: number) {
    if (index < 0 || total < 2) return
    replace({ name: 'seed-reading', seedId: seeds[(index + step + total) % total]!.id })
  }

  // Teclado. Sem lista de dependências: registra de novo a cada render, para as funções
  // sempre verem a quest atual (é barato). Enquanto o pergaminho ou a confirmação estão
  // abertos, as teclas são deles (as setas andam no texto; o Esc fecha o pergaminho).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (editing || confirming || takeQuest.asking) return
      // Alt+← é o "voltar" do app inteiro (NavigationProvider): aqui não mexe.
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'ArrowLeft') go(-1)
      else if (event.key === 'ArrowRight') go(1)
      else if (event.key === 'Escape') backToBoard()
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  async function save(id: string, input: SeedInput): Promise<boolean> {
    const result = await window.inkbound
      .editSeed(id, input)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível salvar. ${result.message}`, { tone: 'error' })
      return false
    }
    await load() // a folha mostra a quest como ficou
    closeForm()
    return true
  }

  // Fechar o pergaminho (salvando ou não): a folha volta, com o foco nela.
  function closeForm() {
    setEditing(false)
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-quest-sheet]')?.focus())
  }

  // Como no manuscrito: excluir algo com texto pede confirmação; sem texto, sai na
  // hora, com Desfazer. (O conto vai junto para a lixeira e volta com o Desfazer.)
  function askToTrash(target: Seed) {
    if (target.story && target.story.wordCount > 0) setConfirming(true)
    else void trash(target)
  }

  async function confirmTrash() {
    if (!seed) return
    setTrashing(true)
    await trash(seed)
    setTrashing(false)
    setConfirming(false)
  }

  async function trash(target: Seed) {
    const result = await window.inkbound
      .trashSeed(target.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir. ${result.message}`, { tone: 'error' })
      return
    }
    void reload() // a contagem do trilho
    // De volta ao quadro, com o foco no aviso vizinho (o seguinte, ou o anterior se ela
    // era a última), como era quando o Excluir ficava no caderno ao lado do quadro.
    const neighbor = seeds[index + 1] ?? seeds[index - 1]
    replace(neighbor ? { name: 'seeds', seedId: neighbor.id } : { name: 'seeds' })
    showToast('Quest na lixeira.', {
      action: { label: 'Desfazer', onClick: () => void restore(target.id, result.deletedAt) }
    })
  }

  // O Desfazer chega depois de esta tela ter saído (o aviso continua na tela por um
  // tempo, onde ela estiver): traz a quest de volta e a reabre, como estava.
  async function restore(id: string, deletedAt: string) {
    const result = await window.inkbound
      .restoreSeed(id, deletedAt)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível desfazer. ${result.message}`, { tone: 'error' })
      return
    }
    void reload()
    navigate({ name: 'seed-reading', seedId: id })
    showToast('A quest voltou para o quadro.')
  }

  return (
    <div className={styles.reading}>
      <div className={styles.top}>
        <button type="button" className={styles.back} onClick={backToBoard}>
          ← Stories Board
        </button>
        {seed && (
          <span className={styles.position} aria-live="polite">
            {index + 1} de {total}
          </span>
        )}
      </div>

      <div className={styles.stage}>
        {list.status === 'failed' && (
          <p className={styles.failure} role="alert">
            Não foi possível ler o quadro. {list.message}
          </p>
        )}
        {list.status === 'ok' && !seed && <EmptyNote>Essa quest não está mais no quadro.</EmptyNote>}
        {seed && editing && (
          <div className={styles.form}>
            <SeedForm
              eyebrow="Editando a quest"
              heading={`Quest de ${questLongDate(seed.createdAt)}`}
              initial={{
                title: seed.title,
                premise: seed.premise,
                inspiration: seed.inspiration,
                size: seed.size,
                fragmentIds: seed.fragments.map((fragment) => fragment.id)
              }}
              attached={seed.fragments}
              submitLabel="Salvar"
              onSave={(input) => save(seed.id, input)}
              onCancel={closeForm}
            />
          </div>
        )}
        {seed && !editing && (
          <SeedNotebook
            seed={seed}
            onTakeQuest={takeQuest.ask}
            taking={takeQuest.busy}
            onEdit={() => setEditing(true)}
            onTrash={() => askToTrash(seed)}
          />
        )}
      </div>

      {/* Anterior · próxima: somem enquanto o pergaminho está aberto (um formulário por vez). */}
      {seed && !editing && (
        <div className={styles.controls}>
          <button
            type="button"
            className={styles.round}
            aria-label="Quest anterior"
            disabled={total < 2}
            onClick={() => go(-1)}
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            className={styles.round}
            aria-label="Próxima quest"
            disabled={total < 2}
            onClick={() => go(1)}
          >
            <ChevronIcon size={16} />
          </button>
        </div>
      )}

      {takeQuest.dialog}

      {confirming && seed?.story && (
        <ConfirmDialog
          open
          title={`Excluir a quest “${seedName(seed)}”?`}
          secondaryLabel="Manter quest"
          onSecondary={() => setConfirming(false)}
          confirmLabel="Mover para a lixeira"
          busyLabel="Movendo…"
          busy={trashing}
          onConfirm={() => void confirmTrash()}
          onClose={() => setConfirming(false)}
        >
          Ela tem um conto com {formatNumber(seed.story.wordCount)}{' '}
          {plural(seed.story.wordCount, 'palavra', 'palavras')}. Nada é apagado: a quest e o conto vão para a
          lixeira, e logo depois aparece a opção Desfazer.
        </ConfirmDialog>
      )}
    </div>
  )
}
