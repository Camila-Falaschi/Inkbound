import { useEffect } from 'react'
import { ToastProvider } from './components/Toast'
import { EditBookScreen } from './features/book/EditBookScreen'
import { OpenBookProvider, useOpenBook } from './features/book/OpenBookProvider'
import { OverviewScreen } from './features/book/OverviewScreen'
import { BrainstormScreen } from './features/brainstorm/BrainstormScreen'
import { CharactersScreen } from './features/characters/CharactersScreen'
import { CommentsScreen } from './features/comments/CommentsScreen'
import { HomeScreen } from './features/home/HomeScreen'
import { IllustrationsScreen } from './features/illustrations/IllustrationsScreen'
import { NotesScreen } from './features/notes/NotesScreen'
import { QuickJump } from './features/quick-jump/QuickJump'
import { PlacesScreen } from './features/places/PlacesScreen'
import { TimelineScreen } from './features/timeline/TimelineScreen'
import { CommonplaceReadingScreen } from './features/commonplace/CommonplaceReadingScreen'
import { CommonplaceScreen } from './features/commonplace/CommonplaceScreen'
import { CommonplaceTabs } from './features/commonplace/CommonplaceTabs'
import { CloseGuard } from './features/manuscript/CloseGuard'
import { HistoryScreen } from './features/manuscript/HistoryScreen'
import { TrashScreen } from './features/manuscript/TrashScreen'
import { useLanguageShortcut } from './features/manuscript/LanguageTabs'
import { ManuscriptScreen } from './features/manuscript/ManuscriptScreen'
import { StructureProvider, useStructure, type StructureState } from './features/manuscript/StructureProvider'
import { LibraryDataProvider } from './features/library/LibraryDataProvider'
import { LibraryDataScreen } from './features/library/LibraryDataScreen'
import { LibraryProvider } from './features/library/LibraryProvider'
import { LibraryScreen } from './features/library/LibraryScreen'
import { NewBookScreen } from './features/library/NewBookScreen'
import { SeedReadingScreen } from './features/seeds/SeedReadingScreen'
import { SeedsScreen } from './features/seeds/SeedsScreen'
import { StoryScreen } from './features/seeds/StoryScreen'
import { BackupScreen } from './features/settings/BackupScreen'
import { SettingsScreen } from './features/settings/SettingsScreen'
import { AppShell } from './layout/AppShell'
import { BookSidebar } from './layout/BookSidebar'
import { Rail } from './layout/Rail'
import { defaultLabel, findPath } from './lib/structure'
import { useSavedAccent } from './lib/appearance'
import { useThemeShortcut } from './lib/useThemeShortcut'
import { BOARD_ROUTES, forgetBoardOrder } from './features/seeds/boardOrder'
import { NavigationProvider, useNavigation } from './navigation/NavigationProvider'
import type { BookRoute } from './navigation/routes'

export function App() {
  useThemeShortcut()
  useSavedAccent() // a cor de destaque guardada (D6)

  return (
    <NavigationProvider>
      <ToastProvider>
        <LibraryProvider>
          <LibraryDataProvider>
            <CurrentScreen />
            <CloseGuard />
          </LibraryDataProvider>
        </LibraryProvider>
      </ToastProvider>
    </NavigationProvider>
  )
}

// Escolhe a tela de acordo com a rota atual.
// As telas de navegação (fora de um livro) têm o trilho azul à esquerda (V3).
function CurrentScreen() {
  const { route } = useNavigation()

  // Saiu do Stories Board (do quadro, da tela de uma quest e do conto): a próxima visita
  // embaralha as quests de novo (boardOrder.ts).
  useEffect(() => {
    if (!BOARD_ROUTES.includes(route.name)) forgetBoardOrder()
  }, [route.name])

  switch (route.name) {
    case 'home':
      return (
        <AppShell title="Início" sidebar={<Rail />}>
          <HomeScreen />
        </AppShell>
      )
    case 'library':
      return (
        <AppShell title="Biblioteca" sidebar={<Rail />}>
          <LibraryScreen />
        </AppShell>
      )
    case 'new-book':
      return (
        <AppShell title="Novo livro" sidebar={<Rail />}>
          <NewBookScreen />
        </AppShell>
      )
    case 'backup':
      return (
        <AppShell title="Backup" sidebar={<Rail />}>
          <BackupScreen />
        </AppShell>
      )
    case 'settings':
      return (
        <AppShell title="Configurações" sidebar={<Rail />}>
          <SettingsScreen />
        </AppShell>
      )
    case 'seeds':
      return (
        <AppShell title="Stories Board" sidebar={<Rail />}>
          <SeedsScreen fromFragment={route.fromFragment ?? null} seedId={route.seedId ?? null} />
        </AppShell>
      )
    case 'seed-reading':
      // Como a leitura do Commonplace, a quest aberta ocupa a janela toda, sem sidebar.
      return (
        <AppShell title="Stories Board — quest" sidebar={null}>
          <SeedReadingScreen seedId={route.seedId} />
        </AppShell>
      )
    case 'seed-story':
      // Como no design (SeedTaken.dc.html), o conto ocupa a janela toda, sem sidebar.
      // "key": cada seed ganha uma tela nova (texto carregado do zero, desfazer próprio).
      return (
        <AppShell title="Stories Board — conto" sidebar={null}>
          <StoryScreen key={route.seedId} seedId={route.seedId} />
        </AppShell>
      )
    case 'commonplace': {
      const filters = { kind: route.kind ?? null }
      return (
        <AppShell title="Commonplace" sidebar={<Rail />}>
          <LibraryDataScreen
            title="Commonplace"
            tagline="Fragmentos que ainda não pertencem a lugar nenhum."
            actions={<CommonplaceTabs filters={filters} />}
          >
            <CommonplaceScreen filters={filters} />
          </LibraryDataScreen>
        </AppShell>
      )
    }
    case 'commonplace-reading':
      // Como no design, a leitura ocupa a janela toda, sem sidebar.
      return (
        <AppShell title="Commonplace — leitura" sidebar={null}>
          <CommonplaceReadingScreen
            filters={{ kind: route.kind ?? null }}
            startId={route.fragmentId ?? null}
          />
        </AppShell>
      )
    case 'book':
      // "key" faz o React criar um provider novo a cada livro aberto:
      // trocar de livro nunca mostra, nem por um instante, dados do anterior.
      return (
        <OpenBookProvider key={route.folderName} folderName={route.folderName}>
          <StructureProvider>
            <BookArea route={route} />
          </StructureProvider>
        </OpenBookProvider>
      )
    default:
      // Se uma rota nova for criada em routes.ts e esquecida aqui,
      // o TypeScript acusa erro nesta linha.
      return assertNever(route)
  }
}

// Área de um livro aberto: a sidebar do livro e a tela da "view" da rota.
function BookArea({ route }: { route: BookRoute }) {
  const { folderName, state } = useOpenBook()
  const structure = useStructure()
  useLanguageShortcut()
  const title = state.status === 'ok' ? state.overview.book.title : folderName
  const { viewTitle, screen } = bookView(route, structure.state)
  // As telas de escrita ficam sem a textura de papel no fundo.
  const writing = route.view === 'manuscript' || route.view === 'brainstorm'
  // Modo foco (D3): só vale no Manuscrito; saindo dele (Alt+←, Ctrl+K...), desliga.
  const { focusMode, setFocusMode } = structure
  const focusing = focusMode && route.view === 'manuscript'
  useEffect(() => {
    if (focusMode && route.view !== 'manuscript') setFocusMode(false)
  }, [focusMode, route.view, setFocusMode])

  return (
    <AppShell title={`${title} — ${viewTitle}`} sidebar={focusing ? null : <BookSidebar />} writing={writing}>
      {screen}
      {/* Ctrl+K: a busca rápida, em qualquer tela do livro. */}
      <QuickJump />
    </AppShell>
  )
}

// O texto da barra de título e a tela de cada área do livro.
function bookView(route: BookRoute, structure: StructureState): { viewTitle: string; screen: React.ReactNode } {
  switch (route.view) {
    case 'overview':
      return { viewTitle: 'Visão geral', screen: <OverviewScreen /> }
    case 'edit':
      return { viewTitle: 'Editar informações', screen: <EditBookScreen /> }
    case 'trash':
      return { viewTitle: 'Lixeira', screen: <TrashScreen /> }
    case 'comments':
      return { viewTitle: 'Comentários e referências', screen: <CommentsScreen route={route} /> }
    case 'characters':
      return { viewTitle: 'Personagens', screen: <CharactersScreen route={route} /> }
    case 'timeline':
      return { viewTitle: 'Linha do tempo', screen: <TimelineScreen route={route} /> }
    case 'places':
      return { viewTitle: 'Lugares', screen: <PlacesScreen route={route} /> }
    case 'illustrations':
      return { viewTitle: 'Ilustrações', screen: <IllustrationsScreen route={route} /> }
    case 'notes':
      return { viewTitle: 'Notas', screen: <NotesScreen route={route} /> }
    case 'brainstorm':
      return { viewTitle: 'Brainstorm', screen: <BrainstormScreen writeAtEnd={route.writeAtEnd ?? false} /> }
    case 'manuscript': {
      // Como no design: "O Último Dragão — Capítulo 1".
      const path = structure.status === 'ok' && route.sceneId ? findPath(structure.nodes, route.sceneId) : null
      const chapter = path?.find((node) => node.kind === 'chapter')
      return {
        viewTitle: chapter ? defaultLabel(chapter) : 'Manuscrito',
        screen: <ManuscriptScreen sceneId={route.sceneId} />
      }
    }
    case 'history': {
      // "O Último Dragão — Histórico do Capítulo 1"
      const path = structure.status === 'ok' ? findPath(structure.nodes, route.sceneId) : null
      const chapter = path?.find((node) => node.kind === 'chapter')
      return {
        viewTitle: chapter ? `Histórico do ${defaultLabel(chapter)}` : 'Histórico',
        screen: <HistoryScreen key={route.sceneId} sceneId={route.sceneId} />
      }
    }
  }
}

function assertNever(value: never): never {
  throw new Error(`Rota sem tela: ${JSON.stringify(value)}`)
}
