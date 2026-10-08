import { wallRoute } from '../features/commonplace/filters'
import { useLibraryData } from '../features/library/LibraryDataProvider'
import { useNavigation } from '../navigation/NavigationProvider'
import styles from './Sidebar.module.css'

// Seção HUMORES da sidebar (design: Commonplace.dc.html). Só aparece na tela do
// Commonplace e só quando há humores em uso: os mais usados primeiro, com quantos
// fragmentos têm cada um. Clicar filtra o mural por aquele humor; clicar de novo
// no humor ativo tira o filtro. O humor escolhido fica na rota da tela, e trocar
// de humor não cria um passo no Alt+← (replace). O filtro de tipo continua o mesmo.
export function MoodNav() {
  const { route, replace } = useNavigation()
  const { state } = useLibraryData()
  if (route.name !== 'commonplace' || state.status !== 'ok' || state.counts.moods.length === 0) return null
  const active = route.mood ?? null
  const kind = route.kind ?? null

  return (
    <nav aria-label="Humores" className={styles.nav}>
      <div className={styles.label}>HUMORES</div>
      {state.counts.moods.map(({ name, count }) => (
        <button
          key={name}
          type="button"
          className={`${styles.item} ${styles.moodItem}`}
          aria-current={name === active ? 'true' : undefined}
          onClick={() => replace(wallRoute({ kind, mood: name === active ? null : name }))}
        >
          <span className={styles.itemLabel}>{name}</span>
          <span className={styles.moodCount}>{count}</span>
        </button>
      ))}
    </nav>
  )
}
