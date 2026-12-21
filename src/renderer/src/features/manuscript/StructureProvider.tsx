import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { AddItemResult, ItemKind, StructureNode, TrashSummaryResult } from '../../../../shared/manuscript'
import type { NameEntry } from '../../../../shared/names'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { useToast } from '../../components/Toast'
import { readFlag, writeFlag } from '../../lib/preferences'
import { findPath, itemLabel, trashMessage } from '../../lib/structure'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { saveOpenText } from './open-text'

// A estrutura do livro aberto (partes, capítulos e cenas) e as ações sobre ela.
// Fica disponível para a árvore da sidebar e para a tela do Manuscrito.
// Cada livro aberto ganha um provider novo (ver App.tsx).
//
// Depois de cada mudança, a árvore é lida de novo do disco: o que aparece
// na tela é sempre o que está gravado no arquivo do livro.
//
// Excluir um item com texto pede confirmação ("Ele tem 2 cenas e 5.230 palavras").
// A caixa de confirmação é desenhada aqui mesmo, junto com a ação.

export type StructureState =
  | { status: 'loading' }
  | { status: 'ok'; nodes: StructureNode[] }
  | { status: 'failed'; message: string }

interface Structure {
  state: StructureState

  /** Idioma dos títulos, das palavras e do texto (null enquanto o livro carrega). */
  language: Language | null
  /** Idiomas do livro, na ordem dele. */
  languages: Language[]
  /** Troca o idioma (abas Português | English | Italiano, Ctrl+Shift+L). */
  setLanguage(language: Language): void
  /** Manuscrito com os idiomas lado a lado (só em livros com mais de um idioma). */
  sideBySide: boolean
  setSideBySide(on: boolean): void
  /** Manuscrito com o Brainstorm ao lado, só para consultar. Ligar um desliga o outro. */
  brainstormOpen: boolean
  setBrainstormOpen(on: boolean): void
  /** Manuscrito com a gaveta do Commonplace ao lado. Ligar um desliga o outro. */
  commonplaceOpen: boolean
  setCommonplaceOpen(on: boolean): void
  /** Manuscrito com o painel de personagens ao lado (só para consultar). Ligar um desliga o outro. */
  charactersOpen: boolean
  setCharactersOpen(on: boolean): void
  /** O personagem mostrado no painel; null = a lista. */
  panelCharacterId: string | null
  /** Mostra um personagem no painel (e abre o painel), ou volta à lista (null). */
  showCharacter(id: string | null): void
  /**
   * Os nomes e apelidos dos personagens, para os editores sublinharem no texto. O painel
   * publica ao abrir e limpa ao fechar: sem o painel, a folha fica limpa (decisão dela).
   */
  characterNames: NameEntry[]
  setCharacterNames(names: NameEntry[]): void
  /**
   * Modo foco (D3): só a folha do manuscrito, sem a sidebar e as barras. Ligar fecha o
   * que estiver ao lado (painel ou lado a lado).
   */
  focusMode: boolean
  setFocusMode(on: boolean): void
  /**
   * A sidebar do livro como um trilho fino, só com os ícones (D4). Recolhida por ela
   * (lembrado entre aberturas) ou pelo lado a lado enquanto ele está aberto.
   */
  railShown: boolean
  /** Recolher (true) ou abrir (false) a sidebar; abrir vale também contra o lado a lado. */
  setSidebarCollapsed(on: boolean): void
  /** O lado a lado pede o trilho ao entrar e solta ao sair. */
  setAutoRail(on: boolean): void
  /** "Alinhar parágrafos" no lado a lado (lembrado; começa ligado). */
  alignParagraphs: boolean
  setAlignParagraphs(on: boolean): void

  /** Cena aberta agora no Manuscrito (vem da rota), ou null. */
  currentSceneId: string | null
  /** Última cena aberta nesta sessão: o item "Manuscrito" volta para ela. */
  lastSceneId: string | null

  /** Partes e capítulos abertos na árvore (mostrando o que têm dentro). */
  expanded: ReadonlySet<string>
  toggleExpanded(id: string): void

  /** Item com o título em edição na árvore, ou null. */
  renamingId: string | null
  startRename(id: string): void
  stopRename(): void

  /** Lê de novo a árvore e o livro (ex.: depois de salvar um texto, as palavras mudam). */
  refresh(): Promise<void>
  addPart(): Promise<void>
  addChapter(partId: string | null): Promise<void>
  addScene(chapterId: string): Promise<void>
  rename(id: string, title: string): Promise<void>
  move(id: string, direction: 'up' | 'down'): Promise<void>
  /** Manda para a lixeira. Se o item tiver texto, pede confirmação antes. */
  trash(node: StructureNode): Promise<void>
  /** Traz da lixeira para o mesmo lugar (Desfazer e tela Lixeira). "label" vai no aviso. Devolve se deu certo. */
  restore(id: string, deletedAt: string, label: string): Promise<boolean>
}

/** O que fica ao lado do texto no Manuscrito (um de cada vez). */
type Beside = 'nothing' | 'otherLanguage' | 'brainstorm' | 'commonplace' | 'characters'

// Botão "não excluir" da confirmação.
const KEEP_LABELS: Record<ItemKind, string> = { part: 'Manter parte', chapter: 'Manter capítulo', scene: 'Manter cena' }

const StructureContext = createContext<Structure | null>(null)

export function StructureProvider({ children }: { children: React.ReactNode }) {
  const { folderName, state: bookState, reload: reloadBook } = useOpenBook()

  // Idioma: o escolhido nas abas, se ainda for um idioma do livro; senão (ou antes
  // de escolher), o primeiro idioma do livro. Vale enquanto o livro está aberto.
  const languages = bookState.status === 'ok' ? bookState.overview.book.languages : []
  // "Continuar" do Início traz o idioma em que ela escreveu por último.
  const { route: openRoute } = useNavigation()
  const routeLanguage = openRoute.name === 'book' && openRoute.view === 'manuscript' ? openRoute.language : undefined
  const [chosenLanguage, setChosenLanguage] = useState<Language | null>(routeLanguage ?? null)
  useEffect(() => {
    if (routeLanguage) setChosenLanguage(routeLanguage)
  }, [routeLanguage])
  const language = chosenLanguage && languages.includes(chosenLanguage) ? chosenLanguage : (languages[0] ?? null)
  // O que fica ao lado do texto no Manuscrito: nada, o outro idioma (lado a lado),
  // o Brainstorm (só leitura) ou a gaveta do Commonplace. É um de cada vez: com
  // três colunas, nenhuma daria para ler direito. Vale enquanto o livro está aberto.
  const [beside, setBeside] = useState<Beside>('nothing')
  const [focusMode, setFocusModeState] = useState(false)
  const [collapsedByHer, setCollapsedByHer] = useState(() => readFlag('sidebarCollapsed', false))
  const [autoRail, setAutoRail] = useState(false)
  const [alignParagraphs, setAlignState] = useState(() => readFlag('alignParagraphs', true))
  // Lado a lado: só vale enquanto o livro tiver mais de um idioma (todos ficam lado a lado).
  const sideBySide = beside === 'otherLanguage' && languages.length > 1
  const brainstormOpen = beside === 'brainstorm'
  const commonplaceOpen = beside === 'commonplace'
  const charactersOpen = beside === 'characters'
  // O personagem do painel fica guardado enquanto o livro está aberto (fechar e abrir
  // o painel volta nele).
  const [panelCharacterId, setPanelCharacterId] = useState<string | null>(null)
  const [characterNames, setCharacterNames] = useState<NameEntry[]>([])
  // Ligar um desliga o outro. Desligar só mexe no que estava ligado: escolher a
  // aba de um idioma (que desliga o lado a lado) não fecha o Brainstorm.
  function toggleBeside(which: Exclude<Beside, 'nothing'>, on: boolean) {
    setBeside((current) => (on ? which : current === which ? 'nothing' : current))
  }
  const { route, navigate } = useNavigation()
  const showToast = useToast()

  const [state, setState] = useState<StructureState>({ status: 'loading' })
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [lastSceneId, setLastSceneId] = useState<string | null>(null)
  const initialized = useRef(false)

  // Exclusão esperando confirmação (item com texto), e se ela está acontecendo agora.
  const [confirming, setConfirming] = useState<{ node: StructureNode; message: string } | null>(null)
  const [trashing, setTrashing] = useState(false)

  // No histórico de um texto, a árvore também marca esse texto.
  const currentSceneId =
    route.name === 'book' && (route.view === 'manuscript' || route.view === 'history') ? route.sceneId : null

  /** Lê a árvore do disco. Devolve os itens lidos (ou null se falhou). */
  // Trocar de idioma cria um "reload" novo, e o efeito mais abaixo lê a árvore de novo.
  const reload = useCallback(async (): Promise<StructureNode[] | null> => {
    if (!language) return null
    try {
      const result = await window.inkbound.getStructure(folderName, language)
      if (result.status === 'failed') {
        setState({ status: 'failed', message: result.message })
        return null
      }
      setState({ status: 'ok', nodes: result.nodes })
      // Na primeira leitura, as partes começam abertas e os capítulos fechados.
      if (!initialized.current) {
        initialized.current = true
        setExpanded(new Set(result.nodes.filter((node) => node.kind === 'part').map((node) => node.id)))
      }
      return result.nodes
    } catch (error) {
      setState({ status: 'failed', message: String(error) })
      return null
    }
  }, [folderName, language])

  // A árvore é lida depois que o livro abriu: a abertura (Visão geral) é que faz
  // a cópia de segurança do dia. Se o livro estava danificado e foi restaurado,
  // o status volta a "ok" e a árvore é lida nesse momento.
  const bookOpened = bookState.status === 'ok'
  useEffect(() => {
    if (bookOpened) void reload()
  }, [bookOpened, reload])

  // Lê de novo a árvore e as informações do livro (o número de capítulos da Visão geral muda).
  async function refresh(): Promise<StructureNode[] | null> {
    const [nodes] = await Promise.all([reload(), reloadBook()])
    return nodes
  }

  function expand(ids: string[]) {
    setExpanded((current) => new Set([...current, ...ids]))
  }

  // Ao abrir uma cena, a parte e o capítulo dela se abrem na árvore.
  // Depende só da cena e de a árvore ter carregado, e não de cada leitura nova:
  // assim, renomear algo não reabre um capítulo que a pessoa fechou.
  const loaded = state.status === 'ok'
  useEffect(() => {
    if (!currentSceneId) return
    setLastSceneId(currentSceneId)
    if (state.status !== 'ok') return
    const path = findPath(state.nodes, currentSceneId)
    if (path) expand(path.map((node) => node.id))
  }, [currentSceneId, loaded])

  // ---------------------------------------------------------------------------
  // Ações
  // ---------------------------------------------------------------------------

  // Depois de criar: mostra o item novo aberto, abre a cena (se houver)
  // e já deixa o título pronto para digitar (Enter grava, Esc deixa sem título).
  async function afterAdd(result: AddItemResult) {
    if (result.status === 'failed') {
      showToast(`Não foi possível criar. ${result.message}`, { tone: 'error' })
      return
    }
    const nodes = await refresh()
    const path = nodes ? findPath(nodes, result.itemId) : null
    if (path) expand(path.map((node) => node.id))
    if (result.sceneId) navigate({ name: 'book', folderName, view: 'manuscript', sceneId: result.sceneId })
    setRenamingId(result.itemId)
  }

  async function addPart() {
    await afterAdd(await window.inkbound.addPart(folderName))
  }

  async function addChapter(partId: string | null) {
    await afterAdd(await window.inkbound.addChapter(folderName, partId))
  }

  async function addScene(chapterId: string) {
    await afterAdd(await window.inkbound.addScene(folderName, chapterId))
  }

  async function rename(id: string, title: string) {
    setRenamingId(null)
    if (!language) return
    const result = await window.inkbound.renameItem(folderName, language, id, title)
    if (result.status === 'failed') {
      showToast(`Não foi possível renomear. ${result.message}`, { tone: 'error' })
      return
    }
    await reload()
  }

  async function move(id: string, direction: 'up' | 'down') {
    const result = await window.inkbound.moveItem(folderName, id, direction)
    if (result.status === 'failed') {
      showToast(`Não foi possível mover. ${result.message}`, { tone: 'error' })
      return
    }
    await reload()
  }

  async function trash(node: StructureNode) {
    // Salva antes o texto aberto: a conta precisa incluir o que acabou de ser digitado.
    await saveOpenText()

    let result: TrashSummaryResult
    try {
      result = await window.inkbound.getTrashSummary(folderName, node.id)
    } catch (error) {
      result = { status: 'failed', message: String(error) }
    }
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir. ${result.message}`, { tone: 'error' })
      return
    }

    const languages = bookState.status === 'ok' ? bookState.overview.book.languages : []
    const message = trashMessage(node, result.summary, languages)
    if (message) setConfirming({ node, message })
    else await trashNow(node) // sem texto: sai na hora, com Desfazer
  }

  async function confirmTrash() {
    if (!confirming) return
    setTrashing(true)
    await trashNow(confirming.node)
    setTrashing(false)
    setConfirming(null)
  }

  async function trashNow(node: StructureNode) {
    const label = itemLabel(node)
    const result = await window.inkbound.trashItem(folderName, node.id)
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir. ${result.message}`, { tone: 'error' })
      return
    }
    await refresh()
    showToast(`“${label}” foi para a lixeira.`, {
      action: { label: 'Desfazer', onClick: () => void restore(node.id, result.deletedAt, label) }
    })
  }

  // O Desfazer pode rodar depois de a pessoa ter saído do livro (o aviso continua na tela).
  // Nesse caso o item volta do mesmo jeito; só a árvore, que já saiu, não é atualizada.
  async function restore(id: string, deletedAt: string, label: string): Promise<boolean> {
    const result = await window.inkbound.restoreItem(folderName, id, deletedAt)
    if (result.status === 'failed') {
      showToast(`Não foi possível restaurar “${label}”. ${result.message}`, { tone: 'error' })
      return false
    }
    await refresh()
    showToast(`“${label}” voltou para a estrutura.`)
    return true
  }

  const value: Structure = {
    state,
    language,
    languages,
    setLanguage: setChosenLanguage,
    sideBySide,
    setSideBySide: (on) => toggleBeside('otherLanguage', on),
    brainstormOpen,
    setBrainstormOpen: (on) => toggleBeside('brainstorm', on),
    commonplaceOpen,
    setCommonplaceOpen: (on) => toggleBeside('commonplace', on),
    charactersOpen,
    setCharactersOpen: (on) => toggleBeside('characters', on),
    panelCharacterId,
    showCharacter: (id) => {
      setPanelCharacterId(id)
      if (id) toggleBeside('characters', true)
    },
    characterNames,
    setCharacterNames,
    focusMode,
    setFocusMode: (on) => {
      if (on) setBeside('nothing')
      setFocusModeState(on)
    },
    railShown: collapsedByHer || autoRail,
    setSidebarCollapsed: (on) => {
      setCollapsedByHer(on)
      writeFlag('sidebarCollapsed', on)
      if (!on) setAutoRail(false) // abrir na mão vale também durante o lado a lado
    },
    setAutoRail,
    alignParagraphs,
    setAlignParagraphs: (on) => {
      setAlignState(on)
      writeFlag('alignParagraphs', on)
    },
    currentSceneId,
    lastSceneId,
    expanded,
    toggleExpanded: (id) =>
      setExpanded((current) => {
        const next = new Set(current)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      }),
    renamingId,
    startRename: setRenamingId,
    stopRename: () => setRenamingId(null),
    refresh: async () => void (await refresh()),
    addPart,
    addChapter,
    addScene,
    rename,
    move,
    trash,
    restore
  }

  return (
    <StructureContext.Provider value={value}>
      {children}
      {confirming && (
        <ConfirmDialog
          open
          title={`Excluir “${itemLabel(confirming.node)}”?`}
          secondaryLabel={KEEP_LABELS[confirming.node.kind]}
          onSecondary={() => setConfirming(null)}
          confirmLabel="Mover para a lixeira"
          busyLabel="Movendo…"
          busy={trashing}
          onConfirm={() => void confirmTrash()}
          onClose={() => setConfirming(null)}
        >
          {confirming.message} Nada é apagado: vai para a lixeira do livro, e logo depois aparece a opção Desfazer.
        </ConfirmDialog>
      )}
    </StructureContext.Provider>
  )
}

export function useStructure(): Structure {
  const structure = useContext(StructureContext)
  if (!structure) throw new Error('useStructure precisa estar dentro de <StructureProvider>')
  return structure
}
