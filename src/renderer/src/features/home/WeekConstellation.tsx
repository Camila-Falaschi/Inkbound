import { useRef, useState } from 'react'
import type { PastWeek } from '../../../../shared/home'
import type { WritingDay } from '../../../../shared/library-data'
import { ChevronIcon, ChevronLeftIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { WeekStars } from './HomeArt'
import styles from './HomeScreen.module.css'

/**
 * A semana em estrelas, com setas para ver as semanas de antes (ajuste 31). Os últimos 7
 * dias já vêm com o Início; as outras semanas são pedidas só quando ela clica, porque o
 * app procura os dias no histórico de cada livro.
 */
export function WeekConstellation({ week }: { week: readonly WritingDay[] }) {
  const showToast = useToast()
  const [weeksAgo, setWeeksAgo] = useState(0)
  const [past, setPast] = useState<PastWeek | null>(null)
  const loading = useRef(false)

  async function goTo(target: number) {
    if (target === 0) {
      setWeeksAgo(0)
      setPast(null)
      return
    }
    if (loading.current) return
    loading.current = true
    const result = await window.inkbound
      .getPastWeek(target)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    loading.current = false
    if (result.status === 'failed') {
      showToast(`Não foi possível ver essa semana. ${result.message}`, { tone: 'error' })
      return
    }
    setPast(result)
    setWeeksAgo(target)
  }

  return (
    <div className={styles.week}>
      <WeekStars week={past ? past.week : week} past={past !== null} />
      <div className={styles.weekNav} role="group" aria-label="Semanas da constelação">
        <button
          type="button"
          className={styles.weekButton}
          aria-label="Semana anterior"
          title="Semana anterior"
          disabled={past !== null && !past.hasEarlier}
          onClick={() => void goTo(weeksAgo + 1)}
        >
          <ChevronLeftIcon size={13} />
        </button>
        <button
          type="button"
          className={styles.weekButton}
          aria-label="Semana seguinte"
          title="Semana seguinte"
          disabled={weeksAgo === 0}
          onClick={() => void goTo(weeksAgo - 1)}
        >
          <ChevronIcon size={13} />
        </button>
      </div>
    </div>
  )
}
