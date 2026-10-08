import { useNavigation } from '../../navigation/NavigationProvider'
import { readingRoute, type CommonplaceFilters } from './filters'
import styles from './CommonplaceTabs.module.css'

// Abas Mural | Leitura, à direita do título do Commonplace (design: Commonplace.dc.html).
// Ficam só no mural: a leitura tem o próprio "← Voltar ao mural".
// A leitura abre com os mesmos filtros do mural.
export function CommonplaceTabs({ filters }: { filters: CommonplaceFilters }) {
  const { navigate } = useNavigation()

  return (
    <nav aria-label="Modo de ver" className={styles.tabs}>
      <button type="button" className={styles.tab} aria-current="page">
        Mural
      </button>
      <button type="button" className={styles.tab} onClick={() => navigate(readingRoute(filters))}>
        Leitura
      </button>
    </nav>
  )
}
