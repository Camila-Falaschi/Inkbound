import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { LibraryEntry } from '../../../../shared/book'

// Guarda a lista de livros para todas as telas que precisam dela
// (a estante e a contagem na sidebar). É lida ao abrir o app e de novo sempre
// que a estante aparece. Depois de criar, editar ou excluir um livro, quem fez
// a mudança também chama reload().

export type LibraryState =
  | { status: 'loading' }
  | { status: 'ok'; entries: LibraryEntry[] }
  | { status: 'failed'; message: string }

interface Library {
  state: LibraryState
  reload(): Promise<void>
}

const LibraryContext = createContext<Library | null>(null)

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LibraryState>({ status: 'loading' })

  // Ao recarregar, a lista atual continua na tela até a nova chegar (sem piscar).
  const reload = useCallback(async () => {
    try {
      const result = await window.inkbound.listBooks()
      setState(
        result.status === 'ok'
          ? { status: 'ok', entries: result.entries }
          : { status: 'failed', message: result.message }
      )
    } catch (error) {
      setState({ status: 'failed', message: String(error) })
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  return <LibraryContext.Provider value={{ state, reload }}>{children}</LibraryContext.Provider>
}

export function useLibrary(): Library {
  const library = useContext(LibraryContext)
  if (!library) throw new Error('useLibrary precisa estar dentro de <LibraryProvider>')
  return library
}
