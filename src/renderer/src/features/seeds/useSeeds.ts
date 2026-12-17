import { useCallback, useEffect, useState } from 'react'
import type { Seed } from '../../../../shared/library-data'
import { arrangeBoard } from './boardOrder'

// As seeds do quadro, lidas do banco ao abrir a tela, na ordem desta visita ao quadro
// (embaralhada ao entrar, parada enquanto ela está nele: ver boardOrder.ts).

export type SeedListState =
  | { status: 'loading' }
  | { status: 'ok'; seeds: Seed[] }
  | { status: 'failed'; message: string }

export function useSeeds() {
  const [list, setList] = useState<SeedListState>({ status: 'loading' })

  /** Lê o quadro do banco de novo (ex.: depois de pregar uma seed, que entra na frente). */
  const load = useCallback(async () => {
    const result = await window.inkbound
      .listSeeds()
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    setList(
      result.status === 'ok'
        ? { status: 'ok', seeds: arrangeBoard(result.seeds) }
        : { status: 'failed', message: result.message }
    )
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return { list, load }
}
