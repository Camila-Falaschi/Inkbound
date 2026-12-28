import { withoutSeparators } from '../../../../shared/separator-text'
import { useEffect, useState } from 'react'
import type { Fragment, FragmentOfTheDayResult } from '../../../../shared/library-data'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useLibraryData } from '../library/LibraryDataProvider'
import { wallRoute } from './filters'
import { fragmentLine } from './fragmentLine'
import styles from './FragmentOfTheDay.module.css'

// Faixa "Do seu Commonplace" na estante (design: Library.dc.html): o fragmento do dia.
// O main sorteia e guarda nas configurações com a data, então ele é o mesmo o dia
// inteiro. Clicar no texto abre ele grande, no Commonplace; "Outro →" sorteia outro, que passa
// a ser o do dia. Sem fragmentos (ou se algo der errado), a faixa não aparece.
export function FragmentOfTheDay() {
  const { navigate } = useNavigation()
  const { state } = useLibraryData()
  const showToast = useToast()
  const [fragment, setFragment] = useState<Fragment | null>(null)
  const total = state.status === 'ok' ? state.counts.fragments : 0

  useEffect(() => {
    let current = true // ignora a resposta se a estante já foi fechada
    void window.inkbound
      .getFragmentOfTheDay()
      .catch((error: unknown): FragmentOfTheDayResult => ({ status: 'failed', message: String(error) }))
      .then((result) => {
        if (!current) return
        if (result.status === 'ok') setFragment(result.fragment)
        else console.error('[inkbound] fragmento do dia:', result.message) // a faixa só não aparece
      })
    return () => {
      current = false
    }
  }, [])

  async function another() {
    const result = await window.inkbound
      .drawAnotherFragmentOfTheDay()
      .catch((error: unknown): FragmentOfTheDayResult => ({ status: 'failed', message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível sortear outro. ${result.message}`, { tone: 'error' })
      return
    }
    setFragment(result.fragment)
  }

  if (!fragment) return null

  return (
    <section aria-label="Do seu Commonplace" className={styles.strip}>
      <span className={styles.label}>DO SEU COMMONPLACE</span>
      <button
        type="button"
        className={styles.text}
        title="Abrir no Commonplace"
        onClick={() => navigate(wallRoute(null, fragment.id))}
      >
        {withoutSeparators(fragmentLine(fragment))}
      </button>
      {/* Com um fragmento só, não há outro para sortear. */}
      {total > 1 && (
        <button type="button" className={styles.another} onClick={() => void another()}>
          Outro →
        </button>
      )}
    </section>
  )
}
