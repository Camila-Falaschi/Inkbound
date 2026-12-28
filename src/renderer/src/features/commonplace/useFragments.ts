import { useCallback, useEffect, useState } from 'react'
import type { Fragment, Tag } from '../../../../shared/library-data'

// A lista de fragmentos do Commonplace e as tags dela, lidas do banco ao abrir a tela.

export type FragmentListState =
  | { status: 'loading' }
  | { status: 'ok'; fragments: Fragment[]; tags: Tag[] }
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
        ? { status: 'ok', fragments: result.fragments, tags: result.tags }
        : { status: 'failed', message: result.message }
    )
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  /** Muda a lista que está na tela, sem ler o banco de novo (ex.: depois de criar). */
  const change = useCallback((update: (fragments: Fragment[]) => Fragment[]) => {
    setList((previous) =>
      previous.status === 'ok' ? { ...previous, fragments: update(previous.fragments) } : previous
    )
  }, [])

  /** O mesmo, para as tags (ex.: uma tag nova). */
  const changeTags = useCallback((update: (tags: Tag[]) => Tag[]) => {
    setList((previous) => (previous.status === 'ok' ? { ...previous, tags: update(previous.tags) } : previous))
  }, [])

  return { list, load, change, changeTags }
}
