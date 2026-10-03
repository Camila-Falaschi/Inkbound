import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { BookOverview } from '../../../../shared/book'

// O livro aberto no momento: carrega as informações dele uma vez e as entrega
// para a sidebar e para a tela do livro. Cada livro aberto ganha um provider novo
// (ver App.tsx), então trocar de livro sempre recomeça do zero.

export type OpenBookState =
  | { status: 'loading' }
  | { status: 'ok'; overview: BookOverview }
  | { status: 'failed'; message: string }

interface OpenBook {
  folderName: string
  state: OpenBookState
  reload(): Promise<void>
}

const OpenBookContext = createContext<OpenBook | null>(null)

export function OpenBookProvider({ folderName, children }: { folderName: string; children: React.ReactNode }) {
  const [state, setState] = useState<OpenBookState>({ status: 'loading' })

  const reload = useCallback(async () => {
    try {
      const result = await window.inkbound.getBookOverview(folderName)
      setState(
        result.status === 'ok'
          ? { status: 'ok', overview: result.overview }
          : { status: 'failed', message: result.message }
      )
    } catch (error) {
      setState({ status: 'failed', message: String(error) })
    }
  }, [folderName])

  useEffect(() => {
    void reload()
  }, [reload])

  return (
    <OpenBookContext.Provider value={{ folderName, state, reload }}>{children}</OpenBookContext.Provider>
  )
}

export function useOpenBook(): OpenBook {
  const openBook = useContext(OpenBookContext)
  if (!openBook) throw new Error('useOpenBook precisa estar dentro de <OpenBookProvider>')
  return openBook
}
