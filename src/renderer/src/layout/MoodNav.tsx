import { useLibraryData } from '../features/library/LibraryDataProvider'
import { useNavigation } from '../navigation/NavigationProvider'
import styles from './Sidebar.module.css'

// Seção HUMORES da sidebar (design: Commonplace.dc.html). Só aparece na tela do
// Commonplace e só quando há humores em uso: os mais usados primeiro, com quantos
// fragmentos têm cada um. Clicar filtra o mural por aquele humor; clicar de novo
// no humor ativo tira o filtro. O humor escolhido fica na rota da tela.
export function MoodNav() {
  const { route, navigate } = useNavigation()
  const { state } = useLibraryData()
  if (route.name !== 'commonplace' || state.status !== 'ok' || state.counts.moods.length === 0) return null
  const active = route.mood ?? null

  return (
    <nav aria-label="Humores" className={styles.nav}>
      <div className={styles.label}>HUMORES</div>
      {state.counts.moods.map(({ name, count }) => (
        <button
          key={name}
          type="button"
          className={`${styles.item} ${styles.moodItem}`}
          aria-current={name === active ? 'true' : undefined}
          onClick={() => navigate(name === active ? { name: 'commonplace' } : { name: 'commonplace', mood: name })}
        >
          <span className={styles.itemLabel}>{name}</span>
          <span className={styles.moodCount}>{count}</span>
        </button>
      ))}
    </nav>
  )
}
