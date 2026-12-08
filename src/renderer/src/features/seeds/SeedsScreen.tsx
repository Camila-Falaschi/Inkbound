import { useEffect, useRef, useState } from 'react'
import type { Fragment, Seed, SeedFragment, SeedInput } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { PlusIcon, ShuffleIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { formatNumber, plural } from '../../lib/format'
import { useNavigation } from '../../navigation/NavigationProvider'
import { fragmentLine } from '../commonplace/fragmentLine'
import { useLibraryData } from '../library/LibraryDataProvider'
import { LibraryDataScreen } from '../library/LibraryDataScreen'
import { drawSeed } from './draw'
import { seedName } from './labels'
import { EMPTY_SEED, SeedForm } from './SeedForm'
import { SeedPaper } from './SeedPaper'
import { useSeeds, type SeedListState } from './useSeeds'
import styles from './SeedsScreen.module.css'

// Stories Board (design: StorySeeds.dc.html): um quadro de quests, com os papéis
// pregados, as que mais puxam primeiro. Não é um kanban: não há colunas nem estados.
// Na interface cada papel é uma "quest"; no código e no banco continua "seed".
// Pregar uma quest nova: pelo botão "Nova quest" ou pelo papel tracejado no fim do
// quadro; o formulário aparece ali mesmo, num papel reto. Pegar a quest (o conto),
// editar e excluir: pelo papel selecionado (SeedPaper). Excluir não pergunta (o
// aviso oferece Desfazer), a não ser que a seed tenha um conto com texto.
//
// "Guardar como quest" (no Commonplace) chega aqui com o id do fragmento na rota: o
// formulário de seed nova abre com a ideia igual ao texto do fragmento, os humores
// dele e ele anexado.
//
// "Sortear uma quest": escolhe um papel (mais chance para quem puxa mais, ver draw.ts);
// o quadro rola até ele, que fica selecionado e dá uma balançadinha.

/** O formulário de seed nova: os dados iniciais e o texto dos fragmentos já anexados. */
interface NewSeed {
  input: SeedInput
  attached: SeedFragment[]
}

const EMPTY_NEW_SEED: NewSeed = { input: EMPTY_SEED, attached: [] }

/** fromFragment: o fragmento do "Guardar como quest" (ou null). */
export function SeedsScreen({ fromFragment }: { fromFragment: string | null }) {
  const { replace } = useNavigation()
  const showToast = useToast()
  // null = formulário fechado.
  const [newSeed, setNewSeed] = useState<NewSeed | null>(null)
  const { list, load } = useSeeds()
  // A sorteada da vez anterior: sortear de novo não repete. Uma ref (e não um estado)
  // porque muda na hora, sem esperar a tela ser redesenhada: cliques em sequência
  // rápida sempre veem a sorteada certa.
  const lastDrawn = useRef<string | null>(null)
  const seeds = list.status === 'ok' ? list.seeds : []

  function draw() {
    const id = drawSeed(seeds, lastDrawn.current)
    if (!id) return
    lastDrawn.current = id
    showDrawn(id)
  }

  // "Guardar como quest": busca o fragmento e abre o formulário a partir dele. Depois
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
      title="Stories Board"
      tagline="Pequenas histórias esperando alguém pegar."
      actions={
        <div className={styles.headerButtons}>
          <Button variant="secondary" onClick={draw} disabled={seeds.length === 0}>
            <span className={styles.buttonContent}>
              <ShuffleIcon />
              Sortear uma quest
            </span>
          </Button>
          {/* Desligado enquanto o formulário está aberto: um botão principal por vez. */}
          <Button onClick={() => setNewSeed(EMPTY_NEW_SEED)} disabled={newSeed !== null}>
            <span className={styles.buttonContent}>
              <PlusIcon size={15} />
              Nova quest
            </span>
          </Button>
        </div>
      }
    >
      <SeedBoard list={list} load={load} newSeed={newSeed} onNewSeedChange={setNewSeed} />
    </LibraryDataScreen>
  )
}

// Mostra o papel sorteado: rola até ele, seleciona (foco) e faz a balançadinha (o CSS
// anima o papel com o atributo data-drawn, e o atributo sai quando a animação acaba).
function showDrawn(id: string) {
  const paper = document.querySelector<HTMLElement>(`[data-seed-id="${id}"]`)
  if (!paper) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  paper.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
  paper.focus({ preventScroll: true })
  // Tirar e pôr o atributo de novo recomeça a animação (quadro com uma seed só sorteia
  // sempre a mesma). Ler offsetWidth no meio obriga o navegador a "ver" a troca.
  paper.removeAttribute('data-drawn')
  void paper.offsetWidth
  paper.setAttribute('data-drawn', '')
  paper.addEventListener('animationend', () => paper.removeAttribute('data-drawn'), { once: true })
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
  /** As seeds do quadro (lidas pelo SeedsScreen, que também precisa delas para sortear). */
  list: SeedListState
  /** Lê o quadro de novo. */
  load(): Promise<void>
  /** O formulário de seed nova (null = fechado). */
  newSeed: NewSeed | null
  onNewSeedChange(newSeed: NewSeed | null): void
}

function SeedBoard({ list, load, newSeed, onNewSeedChange }: SeedBoardProps) {
  const { reload } = useLibraryData()
  const { navigate } = useNavigation()
  const showToast = useToast()
  // Seed com conto esperando a confirmação para ir à lixeira (e se ela está indo agora).
  const [confirming, setConfirming] = useState<Seed | null>(null)
  const [trashing, setTrashing] = useState(false)

  async function add(input: SeedInput): Promise<boolean> {
    const result = await window.inkbound
      .addSeed(input)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível pregar a quest.${result.message}`, { tone: 'error' })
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

  // Como no manuscrito: excluir algo com texto pede confirmação; sem texto, sai na
  // hora, com Desfazer. (O conto vai junto para a lixeira e volta com o Desfazer.)
  function askToTrash(seed: Seed) {
    if (seed.story && seed.story.wordCount > 0) setConfirming(seed)
    else void trash(seed)
  }

  async function confirmTrash() {
    if (!confirming) return
    setTrashing(true)
    await trash(confirming)
    setTrashing(false)
    setConfirming(null)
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
    showToast('Quest na lixeira.', {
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
    showToast('A quest voltou para o quadro.')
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
            onTakeQuest={() => navigate({ name: 'seed-story', seedId: seed.id })}
            onEdit={(input) => edit(seed.id, input)}
            onTrash={() => askToTrash(seed)}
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
            {seeds.length === 0 ? 'Pregar a primeira quest' : 'Pregar uma quest nova'}
          </button>
        )}
      </div>
      {confirming?.story && (
        <ConfirmDialog
          open
          title={`Excluir a quest “${seedName(confirming)}”?`}
          secondaryLabel="Manter quest"
          onSecondary={() => setConfirming(null)}
          confirmLabel="Mover para a lixeira"
          busyLabel="Movendo…"
          busy={trashing}
          onConfirm={() => void confirmTrash()}
          onClose={() => setConfirming(null)}
        >
          Ela tem um conto com {formatNumber(confirming.story.wordCount)}{' '}
          {plural(confirming.story.wordCount, 'palavra', 'palavras')}. Nada é apagado: a quest e o conto vão para a
          lixeira, e logo depois aparece a opção Desfazer.
        </ConfirmDialog>
      )}
    </div>
  )
}
