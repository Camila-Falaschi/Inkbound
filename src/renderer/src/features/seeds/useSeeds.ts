import { useCallback, useEffect, useState } from 'react'
import type { Seed } from '../../../../shared/library-data'

// As seeds do quadro, lidas do banco ao abrir a tela (já na ordem do quadro: pull).

export type SeedListState =
  | { status: 'loading' }
  | { status: 'ok'; seeds: Seed[] }
  | { status: 'failed'; message: string }

export function useSeeds() {
  const [list, setList] = useState<SeedListState>({ status: 'loading' })

  /** Lê o quadro do banco de novo (ex.: depois de pregar uma seed, que entra no lugar do pull dela). */
  const load = useCallback(async () => {
    const result = await window.inkbound
      .listSeeds()
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    setList(
      result.status === 'ok' ? { status: 'ok', seeds: result.seeds } : { status: 'failed', message: result.message }
    )
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return { list, load }
}
