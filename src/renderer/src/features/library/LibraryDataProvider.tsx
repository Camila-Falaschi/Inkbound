import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { LibraryCounts } from '../../../../shared/library-data'

// O banco da biblioteca (Stories Board e Commonplace): as contagens da sidebar e,
// se o arquivo estiver danificado, o que é preciso para restaurar.
// É lido ao abrir o app; quem muda algo nele (C1, S1...) chama reload().

export type LibraryDataState =
  | { status: 'loading' }
  | { status: 'ok'; counts: LibraryCounts }
  | { status: 'damaged'; message: string; latestCopyAt: string | null }
  | { status: 'failed'; message: string }

interface LibraryData {
  state: LibraryDataState
  reload(): Promise<void>
}

const LibraryDataContext = createContext<LibraryData | null>(null)

export function LibraryDataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LibraryDataState>({ status: 'loading' })

  const reload = useCallback(async () => {
    try {
      const result = await window.inkbound.getLibraryData()
      setState(result.status === 'ok' ? { status: 'ok', counts: result.counts } : result)
    } catch (error) {
      setState({ status: 'failed', message: String(error) })
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  return <LibraryDataContext.Provider value={{ state, reload }}>{children}</LibraryDataContext.Provider>
}

export function useLibraryData(): LibraryData {
  const data = useContext(LibraryDataContext)
  if (!data) throw new Error('useLibraryData precisa estar dentro de <LibraryDataProvider>')
  return data
}
