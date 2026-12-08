import { useEffect, useRef, useState } from 'react'
import type { Fragment, Seed, SeedFragment, SeedInput } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { PlusIcon, SparkleIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { formatNumber, plural } from '../../lib/format'
import { useNavigation } from '../../navigation/NavigationProvider'
import { fragmentLine } from '../commonplace/fragmentLine'
import { useLibraryData } from '../library/LibraryDataProvider'
import { LibraryDataScreen } from '../library/LibraryDataScreen'
import { drawSeed } from './draw'
import { questNumberLabel, seedName } from './labels'
import { EMPTY_SEED, SeedForm } from './SeedForm'
import { SeedNotebook } from './SeedNotebook'
import { SeedPaper } from './SeedPaper'
import { useSeeds, type SeedListState } from './useSeeds'
import styles from './SeedsScreen.module.css'

// Stories Board (V5, design: QuestBoard.dc.html e StorySeeds.dc.html): um quadro de
// veludo azul-marinho com moldura dourada, com os avisos pregados, os que mais puxam
// primeiro. Não é um kanban: não há colunas nem estados.
// Na interface cada papel é uma "quest"; no código e no banco continua "seed".
//
// Ao lado do quadro fica o caderno da quest escolhida (SeedNotebook): clicar num aviso
// (ou andar com as setas) escolhe; ao abrir, a primeira já vem escolhida. Pegar a quest
// (o conto), editar e excluir ficam no caderno. Pregar uma quest nova (pelo botão "Nova
// quest" ou pelo aviso tracejado no quadro) e editar abrem o pergaminho (SeedForm) no
// lugar do caderno. Excluir não pergunta (o aviso oferece Desfazer), a não ser que a
// seed tenha um conto com texto.
//
// "Guardar como quest" (no Commonplace) chega aqui com o id do fragmento na rota: o
// formulário de seed nova abre com a ideia igual ao texto do fragmento, os humores
// dele e ele anexado.
//
// "Sortear uma quest": escolhe um aviso (mais chance para quem puxa mais, ver draw.ts);
// o quadro rola até ele, que fica escolhido e dá uma balançadinha.

/** O formulário de seed nova: os dados iniciais e o texto dos fragmentos já anexados. */
interface NewSeed {
  input: SeedInput
  attached: SeedFragment[]
}

const EMPTY_NEW_SEED: NewSeed = { input: EMPTY_SEED, attached: [] }

/**
 * fromFragment: o fragmento do "Guardar como quest" (ou null).
 * seedId: a quest que já vem escolhida (a quest do dia, no Início), ou null.
 */
export function SeedsScreen({ fromFragment, seedId }: { fromFragment: string | null; seedId: string | null }) {
  const { replace } = useNavigation()
  const showToast = useToast()
  // null = formulário fechado.
  const [newSeed, setNewSeed] = useState<NewSeed | null>(null)
  // A quest sendo editada no pergaminho (null = nenhuma).
  const [editingId, setEditingId] = useState<string | null>(null)
  // A quest escolhida (null, ou uma que saiu do quadro = a primeira).
  const [selectedId, setSelectedId] = useState<string | null>(seedId)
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
    setSelectedId(id)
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

  // A quest do dia, vinda do Início: quando o quadro chega, rola até ela e põe o foco
  // nela, como no sorteio. Depois o pedido sai da rota (voltar não rola de novo).
  const loaded = list.status === 'ok'
  useEffect(() => {
    if (!seedId || !loaded) return
    showDrawn(seedId)
    replace({ name: 'seeds' })
    // Só quando o quadro chega: "replace" muda a cada passo do histórico.
  }, [seedId, loaded])

  return (
    <LibraryDataScreen
      title="Stories Board"
      tagline="Pequenas histórias esperando alguém pegar."
      ribbon
      actions={
        <div className={styles.headerButtons}>
          <Button variant="secondary" onClick={draw} disabled={seeds.length === 0}>
            <span className={styles.buttonContent}>
              <SparkleIcon />
              Sortear uma quest
            </span>
          </Button>
          {/* Desligado enquanto o pergaminho está aberto: um formulário por vez. */}
          <Button onClick={() => setNewSeed(EMPTY_NEW_SEED)} disabled={newSeed !== null || editingId !== null}>
            <span className={styles.buttonContent}>
              <PlusIcon size={15} />
              Nova quest
            </span>
          </Button>
        </div>
      }
    >
      <SeedBoard
        list={list}
        load={load}
        newSeed={newSeed}
        onNewSeedChange={setNewSeed}
        editingId={editingId}
        onEditingChange={setEditingId}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
    </LibraryDataScreen>
  )
}

// Mostra o aviso sorteado: rola até ele, põe o foco nele e faz a balançadinha (o CSS
// anima o aviso com o atributo data-drawn, e o atributo sai quando a animação acaba).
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
  /** A quest sendo editada (null = nenhuma). */
  editingId: string | null
  onEditingChange(id: string | null): void
  /** A quest escolhida (null = a primeira). */
  selectedId: string | null
  onSelect(id: string): void
}

// Depois que o React desenhar o quadro: rola até o aviso (se ele mudou de lugar ou é
// novo) e, se pedido, põe o foco nele.
function revealNotice(id: string, focus: boolean) {
  requestAnimationFrame(() => {
    const notice = document.querySelector<HTMLElement>(`[data-seed-id="${id}"]`)
    notice?.scrollIntoView({ block: 'nearest' })
    if (focus) notice?.focus({ preventScroll: true })
  })
}

function SeedBoard(props: SeedBoardProps) {
  const { list, load, newSeed, onNewSeedChange, editingId, onEditingChange, selectedId, onSelect } = props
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
    // Lê o quadro de novo: a seed nova entra no lugar do pull dela, já escolhida.
    await load()
    void reload() // atualiza a contagem do trilho e as sugestões de humor
    onNewSeedChange(null)
    onSelect(result.seed.id)
    revealNotice(result.seed.id, true)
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
    await load() // o pull pode ter mudado: o aviso vai para o lugar novo
    void reload() // os humores podem ter mudado (sugestões)
    onEditingChange(null)
    revealNotice(id, true)
    return true
  }

  // Fechar o pergaminho sem salvar: o foco volta para o aviso escolhido.
  function cancelForm() {
    onNewSeedChange(null)
    onEditingChange(null)
    if (selected) revealNotice(selected.id, true)
  }

  // Setas (e Home/End) andam entre os avisos, escolhendo cada um, como num grupo de
  // opções: assim o Tab sai do quadro direto para o caderno.
  function moveSelection(event: React.KeyboardEvent, index: number) {
    const steps: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    let next: number | null = null
    if (event.key in steps) next = (index + steps[event.key]! + seeds.length) % seeds.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = seeds.length - 1
    const seed = next === null ? undefined : seeds[next]
    if (!seed) return
    event.preventDefault()
    onSelect(seed.id)
    document.querySelector<HTMLElement>(`[data-seed-id="${seed.id}"]`)?.focus()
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
    // A escolha e o foco passam para o aviso vizinho (o seguinte, ou o anterior se ela
    // era a última): o botão Excluir some junto com ela, e o foco não fica perdido.
    const index = seeds.findIndex((other) => other.id === seed.id)
    const neighbor = seeds[index + 1] ?? seeds[index - 1]
    await load()
    void reload()
    if (neighbor) {
      onSelect(neighbor.id)
      revealNotice(neighbor.id, true)
    }
    showToast('Quest na lixeira.', {
      action: { label: 'Desfazer', onClick: () => void restore(seed.id, result.deletedAt) }
    })
  }

  // O Desfazer pode ser clicado depois de sair do quadro (o aviso continua na tela).
  // Lê o quadro de novo: a seed volta ao lugar do pull dela, escolhida e com o foco
  // (fora do quadro não há aviso para focar, e nada acontece).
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
    onSelect(id)
    revealNotice(id, true)
    showToast('A quest voltou para o quadro.')
  }

  const seeds = list.status === 'ok' ? list.seeds : []
  // A escolhida; se ela saiu do quadro (excluída), a primeira.
  const selected = seeds.find((seed) => seed.id === selectedId) ?? seeds[0] ?? null
  const editing = editingId ? (seeds.find((seed) => seed.id === editingId) ?? null) : null
  const formOpen = newSeed !== null || editing !== null

  if (list.status === 'loading') return null
  if (list.status === 'failed') {
    return (
      <p className={styles.failure} role="alert">
        Não foi possível ler o quadro. {list.message}
      </p>
    )
  }

  // Ao lado do quadro: o pergaminho (quest nova ou edição) ou o caderno da escolhida.
  let panel: React.ReactNode = null
  if (newSeed) {
    panel = (
      <SeedForm
        eyebrow="Um aviso novo"
        heading="Pregar uma quest nova"
        initial={newSeed.input}
        attached={newSeed.attached}
        submitLabel="Pregar"
        onSave={add}
        onCancel={cancelForm}
      />
    )
  } else if (editing) {
    panel = (
      <SeedForm
        key={editing.id}
        eyebrow="Editando a quest"
        heading={questNumberLabel(editing.number)}
        initial={{
          title: editing.title,
          premise: editing.premise,
          size: editing.size,
          pull: editing.pull,
          moods: editing.moods,
          fragmentIds: editing.fragments.map((fragment) => fragment.id)
        }}
        attached={editing.fragments}
        submitLabel="Salvar"
        onSave={(input) => edit(editing.id, input)}
        onCancel={cancelForm}
      />
    )
  } else if (selected) {
    panel = (
      <SeedNotebook
        seed={selected}
        onTakeQuest={() => navigate({ name: 'seed-story', seedId: selected.id })}
        onEdit={() => onEditingChange(selected.id)}
        onTrash={() => askToTrash(selected)}
      />
    )
  }

  return (
    <div className={styles.area}>
      {seeds.length > 1 && <p className={styles.sortNote}>Ordenadas pelo pull: as que mais puxam vêm primeiro.</p>}
      <div className={panel ? styles.layout : `${styles.layout} ${styles.boardOnly}`}>
        <div className={styles.board}>
          <BoardCorner className={styles.cornerTopLeft} />
          <BoardCorner className={styles.cornerTopRight} />
          <BoardCorner className={styles.cornerBottomLeft} />
          <BoardCorner className={styles.cornerBottomRight} />
          <div role="radiogroup" aria-label="Quests no quadro" className={styles.notices}>
            {seeds.map((seed, index) => (
              <SeedPaper
                key={seed.id}
                seed={seed}
                selected={seed.id === selected?.id}
                onSelect={() => onSelect(seed.id)}
                onKeyDown={(event) => moveSelection(event, index)}
              />
            ))}
            {/* O aviso tracejado: desligado enquanto o pergaminho está aberto. */}
            <button
              type="button"
              className={styles.slot}
              disabled={formOpen}
              onClick={() => onNewSeedChange(EMPTY_NEW_SEED)}
            >
              <PlusIcon size={18} />
              {seeds.length === 0 ? 'Pregar a primeira quest' : 'Pregar uma quest nova'}
            </button>
          </div>
        </div>
        {panel && <div className={styles.panel}>{panel}</div>}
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

/** O arabesco dourado de cada canto do veludo (o mesmo desenho, espelhado pelo CSS). */
function BoardCorner({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 60 60" aria-hidden="true">
      <path d="M3 57 V18 C3 9 9 3 18 3 H57" className={styles.cornerLine} />
      <path d="M10 36 C10 19 19 10 36 10" className={styles.cornerLine} />
      <path d="M17 17 C25 15 31 20 27 27 C22 26 18 22 17 17 Z" className={styles.cornerLeaf} />
    </svg>
  )
}
