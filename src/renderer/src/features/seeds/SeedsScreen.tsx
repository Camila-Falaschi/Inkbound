import { useEffect, useRef, useState } from 'react'
import type { Fragment, SeedFragment, SeedInput } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { PlusIcon, SparkleIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { fragmentLine } from '../commonplace/fragmentLine'
import { useLibraryData } from '../library/LibraryDataProvider'
import { LibraryDataScreen } from '../library/LibraryDataScreen'
import { drawSeed } from './draw'
import { EMPTY_SEED, SeedForm } from './SeedForm'
import { SeedPaper } from './SeedPaper'
import { useSeeds, type SeedListState } from './useSeeds'
import styles from './SeedsScreen.module.css'

// Stories Board (V5, design: QuestBoard.dc.html e StorySeeds.dc.html): um quadro de
// veludo azul-marinho com moldura dourada, com os avisos pregados na ordem do número
// (a Nº 01 primeiro; as novas entram no fim). Não é um kanban: não há colunas nem estados.
// Na interface cada papel é uma "quest"; no código e no banco continua "seed".
//
// Clicar num aviso (ou Enter) abre a quest numa tela só dela (SeedReadingScreen, desde o
// ajuste 3 em 2026-12-16; antes ela aparecia num caderno ao lado do quadro). Ler, pegar
// a quest (o conto), editar e excluir ficam lá; o quadro ocupa a largura toda. As setas
// andam entre os avisos; o aviso da vez brilha em dourado (ao voltar de uma quest, é ela).
//
// Pregar uma quest nova (pelo botão "Nova quest" ou pelo aviso tracejado no quadro) abre
// o pergaminho (SeedForm) ao lado do quadro. "Guardar como quest" (no Commonplace) chega
// aqui com o id do fragmento na rota: o pergaminho abre com a ideia igual ao texto do
// fragmento e ele anexado.
//
// "Sortear uma quest": escolhe um aviso (todos com a mesma chance, ver draw.ts); o quadro
// rola até ele, que dá uma balançadinha, e então a quest abre.

/** O formulário de seed nova: os dados iniciais e o texto dos fragmentos já anexados. */
interface NewSeed {
  input: SeedInput
  attached: SeedFragment[]
}

const EMPTY_NEW_SEED: NewSeed = { input: EMPTY_SEED, attached: [] }

/** Quanto o sorteio espera antes de abrir a quest: a balançadinha dura 650 ms. */
const DRAW_OPEN_DELAY = 700
/** Sem animação (pedido do sistema), uma pausa curta para ver qual foi sorteada. */
const DRAW_OPEN_DELAY_REDUCED = 300

/**
 * fromFragment: o fragmento do "Guardar como quest" (ou null).
 * seedId: o aviso que recebe o foco (a quest de onde ela voltou), ou null.
 */
export function SeedsScreen({ fromFragment, seedId }: { fromFragment: string | null; seedId: string | null }) {
  const { navigate, replace } = useNavigation()
  const showToast = useToast()
  // null = formulário fechado.
  const [newSeed, setNewSeed] = useState<NewSeed | null>(null)
  // O aviso da vez: o que brilha e entra no Tab (null, ou um que saiu do quadro = o primeiro).
  const [currentId, setCurrentId] = useState<string | null>(seedId)
  const { list, load } = useSeeds()
  // A sorteada da vez anterior: sortear de novo não repete. Uma ref (e não um estado)
  // porque muda na hora, sem esperar a tela ser redesenhada: cliques em sequência
  // rápida sempre veem a sorteada certa.
  const lastDrawn = useRef<string | null>(null)
  // O relógio que abre a sorteada depois da balançadinha (um sorteio novo recomeça).
  const drawTimer = useRef<number | undefined>(undefined)
  const seeds = list.status === 'ok' ? list.seeds : []

  function draw() {
    const id = drawSeed(seeds, lastDrawn.current)
    if (!id) return
    lastDrawn.current = id
    setCurrentId(id)
    const reduceMotion = showDrawn(id)
    window.clearTimeout(drawTimer.current)
    drawTimer.current = window.setTimeout(
      () => navigate({ name: 'seed-reading', seedId: id }),
      reduceMotion ? DRAW_OPEN_DELAY_REDUCED : DRAW_OPEN_DELAY
    )
  }

  // Saindo do quadro antes de a sorteada abrir (ex.: Alt+←), ela não abre mais.
  useEffect(() => () => window.clearTimeout(drawTimer.current), [])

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

  // Voltando de uma quest ("← Stories Board", ou depois de excluir uma): quando o quadro
  // chega, o aviso dela vira o da vez, com o foco. Depois o pedido sai da rota.
  const loaded = list.status === 'ok'
  useEffect(() => {
    if (!seedId || !loaded) return
    setCurrentId(seedId)
    revealNotice(seedId, true)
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
          <Button onClick={() => setNewSeed(EMPTY_NEW_SEED)} disabled={newSeed !== null}>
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
        currentId={currentId}
        onCurrentChange={setCurrentId}
      />
    </LibraryDataScreen>
  )
}

// Mostra o aviso sorteado: rola até ele, põe o foco nele e faz a balançadinha (o CSS
// anima o aviso com o atributo data-drawn, e o atributo sai quando a animação acaba).
// Devolve se o sistema pediu menos animação (aí não há balançadinha).
function showDrawn(id: string): boolean {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const paper = document.querySelector<HTMLElement>(`[data-seed-id="${id}"]`)
  if (!paper) return reduceMotion
  paper.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
  paper.focus({ preventScroll: true })
  // Tirar e pôr o atributo de novo recomeça a animação (quadro com uma seed só sorteia
  // sempre a mesma). Ler offsetWidth no meio obriga o navegador a "ver" a troca.
  paper.removeAttribute('data-drawn')
  void paper.offsetWidth
  paper.setAttribute('data-drawn', '')
  paper.addEventListener('animationend', () => paper.removeAttribute('data-drawn'), { once: true })
  return reduceMotion
}

// A seed nova a partir de um fragmento: a ideia é o texto dele (a palavra com o
// significado, a citação com a fonte), com ele anexado.
function newSeedFrom(fragment: Fragment): NewSeed {
  const { id, kind, text, source, meaning } = fragment
  return {
    input: { ...EMPTY_SEED, premise: fragmentLine(fragment), fragmentIds: [id] },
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
  /** O aviso da vez (null = o primeiro). */
  currentId: string | null
  onCurrentChange(id: string): void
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

function SeedBoard({ list, load, newSeed, onNewSeedChange, currentId, onCurrentChange }: SeedBoardProps) {
  const { reload } = useLibraryData()
  const { navigate } = useNavigation()
  const showToast = useToast()

  async function add(input: SeedInput): Promise<boolean> {
    const result = await window.inkbound
      .addSeed(input)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível pregar a quest.${result.message}`, { tone: 'error' })
      return false
    }
    // Lê o quadro de novo: a seed nova entra no fim, como o aviso da vez.
    await load()
    void reload() // atualiza a contagem do trilho
    onNewSeedChange(null)
    onCurrentChange(result.seed.id)
    revealNotice(result.seed.id, true)
    return true
  }

  // Fechar o pergaminho sem salvar: o foco volta para o aviso da vez.
  function cancelForm() {
    onNewSeedChange(null)
    if (current) revealNotice(current.id, true)
  }

  // Setas (e Home/End) andam entre os avisos, como num grupo de opções: só o aviso da vez
  // entra no Tab, e o Tab sai do quadro direto para o aviso tracejado.
  function moveFocus(event: React.KeyboardEvent, index: number) {
    const steps: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    let next: number | null = null
    if (event.key in steps) next = (index + steps[event.key]! + seeds.length) % seeds.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = seeds.length - 1
    const seed = next === null ? undefined : seeds[next]
    if (!seed) return
    event.preventDefault()
    onCurrentChange(seed.id)
    document.querySelector<HTMLElement>(`[data-seed-id="${seed.id}"]`)?.focus()
  }

  const seeds = list.status === 'ok' ? list.seeds : []
  // O aviso da vez; se ele saiu do quadro (excluído), o primeiro.
  const current = seeds.find((seed) => seed.id === currentId) ?? seeds[0] ?? null

  if (list.status === 'loading') return null
  if (list.status === 'failed') {
    return (
      <p className={styles.failure} role="alert">
        Não foi possível ler o quadro. {list.message}
      </p>
    )
  }

  return (
    <div className={styles.area}>
      <div className={newSeed ? styles.layout : `${styles.layout} ${styles.boardOnly}`}>
        <div className={styles.board}>
          <BoardCorner className={styles.cornerTopLeft} />
          <BoardCorner className={styles.cornerTopRight} />
          <BoardCorner className={styles.cornerBottomLeft} />
          <BoardCorner className={styles.cornerBottomRight} />
          <div role="group" aria-label="Quests no quadro" className={styles.notices}>
            {seeds.map((seed, index) => (
              <SeedPaper
                key={seed.id}
                seed={seed}
                current={seed.id === current?.id}
                onOpen={() => navigate({ name: 'seed-reading', seedId: seed.id })}
                onFocus={() => onCurrentChange(seed.id)}
                onKeyDown={(event) => moveFocus(event, index)}
              />
            ))}
            {/* O aviso tracejado: desligado enquanto o pergaminho está aberto. */}
            <button
              type="button"
              className={styles.slot}
              disabled={newSeed !== null}
              onClick={() => onNewSeedChange(EMPTY_NEW_SEED)}
            >
              <PlusIcon size={18} />
              {seeds.length === 0 ? 'Pregar a primeira quest' : 'Pregar uma quest nova'}
            </button>
          </div>
        </div>
        {newSeed && (
          <div className={styles.panel}>
            <SeedForm
              eyebrow="Um aviso novo"
              heading="Pregar uma quest nova"
              initial={newSeed.input}
              attached={newSeed.attached}
              submitLabel="Pregar"
              onSave={add}
              onCancel={cancelForm}
            />
          </div>
        )}
      </div>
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
