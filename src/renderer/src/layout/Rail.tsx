import { CommonplaceIcon, GuildIcon, HomeIcon, LibraryIcon, LockIcon, PlusIcon, SeedIcon, SettingsIcon } from '../components/icons'
import { useLibraryData } from '../features/library/LibraryDataProvider'
import { useLibrary } from '../features/library/LibraryProvider'
import { useNavigation } from '../navigation/NavigationProvider'
import type { Route } from '../navigation/routes'
import styles from './Rail.module.css'

// Trilho azul de 84 px das telas de navegação (design: Library.dc.html, QuestBoard.dc.html,
// Commonplace.dc.html, NewBook.dc.html). Os botões são só ícones num aro dourado; o nome,
// com a contagem quando há, aparece ao passar o mouse e é o que o leitor de tela lê.
export function Rail() {
  const { state } = useLibrary()
  const { state: data } = useLibraryData()
  const bookCount = state.status === 'ok' ? state.entries.length : 0
  const counts = data.status === 'ok' ? data.counts : { seeds: 0, fragments: 0, names: 0 }

  return (
    <nav aria-label="Navegação" className={styles.rail}>
      {/* O "I" de Inkbound, em letra dourada. */}
      <span aria-hidden="true" className={styles.monogram}>
        I
      </span>
      <RailButton to={{ name: 'home' }} label="Início">
        <HomeIcon size={19} />
      </RailButton>
      <RailButton to={{ name: 'library' }} label="Meus livros" count={bookCount}>
        <LibraryIcon size={19} />
      </RailButton>
      <RailButton to={{ name: 'seeds' }} label="Stories Board" count={counts.seeds}>
        <SeedIcon size={19} />
      </RailButton>
      <RailButton to={{ name: 'commonplace' }} label="Commonplace" count={counts.fragments}>
        <CommonplaceIcon size={19} />
      </RailButton>
      <RailButton to={{ name: 'guild' }} label="Guild" count={counts.names}>
        <GuildIcon size={19} />
      </RailButton>
      <RailButton to={{ name: 'new-book' }} label="Novo livro">
        <PlusIcon size={19} />
      </RailButton>

      {/* Backup e Configurações ficam embaixo, separados dos outros. */}
      <span className={styles.spacer} />
      <RailButton to={{ name: 'backup' }} label="Backup">
        <LockIcon size={19} />
      </RailButton>
      <RailButton to={{ name: 'settings' }} label="Configurações">
        <SettingsIcon size={19} />
      </RailButton>
    </nav>
  )
}

interface RailButtonProps {
  to: Route
  label: string
  /** Quantos itens a tela tem (livros, quests, fragmentos, nomes). Zero não aparece. */
  count?: number
  children: React.ReactNode
}

function RailButton({ to, label, count = 0, children }: RailButtonProps) {
  const { route, navigate } = useNavigation()
  const name = count > 0 ? `${label} (${count})` : label
  return (
    <button
      type="button"
      className={styles.button}
      // aria-current marca o botão da tela atual; o CSS acende o aro dele.
      aria-current={route.name === to.name ? 'page' : undefined}
      aria-label={name}
      title={name}
      onClick={() => navigate(to)}
    >
      {children}
    </button>
  )
}
