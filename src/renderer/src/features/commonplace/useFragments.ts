import { useCallback, useEffect, useState } from 'react'
import type { Fragment } from '../../../../shared/library-data'

// A lista de fragmentos do Commonplace, lida do banco ao abrir a tela.
// Usada pelo mural e pela leitura.

export type FragmentListState =
  | { status: 'loading' }
  | { status: 'ok'; fragments: Fragment[] }
  | { status: 'failed'; message: string }

export function useFragments() {
  const [list, setList] = useState<FragmentListState>({ status: 'loading' })

  /** Lê a lista do banco de novo (ex.: depois de um Desfazer). */
  const load = useCallback(async () => {
    const result = await window.inkbound
      .listFragments()
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    setList(
      result.status === 'ok'
        ? { status: 'ok', fragments: result.fragments }
        : { status: 'failed', message: result.message }
    )
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  /** Muda a lista que está na tela, sem ler o banco de novo (ex.: depois de criar). */
  const change = useCallback((update: (fragments: Fragment[]) => Fragment[]) => {
    setList((previous) =>
      previous.status === 'ok' ? { status: 'ok', fragments: update(previous.fragments) } : previous
    )
  }, [])

  return { list, load, change }
}
