import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { AddItemResult, StructureNode } from '../../../../shared/manuscript'
import { useToast } from '../../components/Toast'
import { findPath, itemLabel } from '../../lib/structure'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'

// A estrutura do livro aberto (partes, capítulos e cenas) e as ações sobre ela.
// Fica disponível para a árvore da sidebar e para a tela do Manuscrito.
// Cada livro aberto ganha um provider novo (ver App.tsx).
//
// Depois de cada mudança, a árvore é lida de novo do disco: o que aparece
// na tela é sempre o que está gravado no arquivo do livro.

export type StructureState =
  | { status: 'loading' }
  | { status: 'ok'; nodes: StructureNode[] }
  | { status: 'failed'; message: string }

interface Structure {
  state: StructureState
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
  trash(node: StructureNode): Promise<void>
}

const StructureContext = createContext<Structure | null>(null)

export function StructureProvider({ children }: { children: React.ReactNode }) {
  const { folderName, state: bookState, reload: reloadBook } = useOpenBook()
  const { route, navigate } = useNavigation()
  const showToast = useToast()

  const [state, setState] = useState<StructureState>({ status: 'loading' })
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [lastSceneId, setLastSceneId] = useState<string | null>(null)
  const initialized = useRef(false)

  const currentSceneId = route.name === 'book' && route.view === 'manuscript' ? route.sceneId : null

  /** Lê a árvore do disco. Devolve os itens lidos (ou null se falhou). */
  const reload = useCallback(async (): Promise<StructureNode[] | null> => {
    try {
      const result = await window.inkbound.getStructure(folderName)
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
  }, [folderName])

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
    const result = await window.inkbound.renameItem(folderName, id, title)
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
    const label = itemLabel(node)
    const result = await window.inkbound.trashItem(folderName, node.id)
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir. ${result.message}`, { tone: 'error' })
      return
    }
    await refresh()
    showToast(`“${label}” foi para a lixeira.`, {
      action: { label: 'Desfazer', onClick: () => void undoTrash(node.id, label, result.deletedAt) }
    })
  }

  // Pode rodar depois de a pessoa ter saído do livro (o aviso continua na tela).
  // Nesse caso o item volta do mesmo jeito; só a árvore, que já saiu, não é atualizada.
  async function undoTrash(id: string, label: string, deletedAt: string) {
    const result = await window.inkbound.restoreItem(folderName, id, deletedAt)
    if (result.status === 'failed') {
      showToast(`Não foi possível desfazer. ${result.message}`, { tone: 'error' })
      return
    }
    await refresh()
    showToast(`“${label}” voltou para a estrutura.`)
  }

  const value: Structure = {
    state,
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
    trash
  }

  return <StructureContext.Provider value={value}>{children}</StructureContext.Provider>
}

export function useStructure(): Structure {
  const structure = useContext(StructureContext)
  if (!structure) throw new Error('useStructure precisa estar dentro de <StructureProvider>')
  return structure
}
