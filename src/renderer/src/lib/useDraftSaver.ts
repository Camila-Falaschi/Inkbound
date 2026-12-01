import { useCallback, useEffect, useRef, useState } from 'react'
import { useToast } from '../components/Toast'
import { registerOpenText } from '../features/manuscript/open-text'

// O salvamento automático de um registro editado direto na tela (a ficha de um
// personagem, um evento da linha do tempo...):
// - change: o registro mudou. Salva 0,7 s depois da última mudança (enquanto ela
//   digita, espera; uma pausa curta basta).
// - flush: salva já o que estiver esperando (ao trocar de registro, criar, excluir,
//   sair da tela ou fechar a janela). Devolve se deu certo.
// Os salvamentos vão um depois do outro, nunca dois ao mesmo tempo. Se um falhar, o
// registro continua na tela e a próxima mudança (ou o próximo flush) tenta de novo.

export type SaveStatus = 'saved' | 'saving' | 'failed'

type SaveResult = { status: 'saved' } | { status: 'failed'; message: string }

const DELAY_MS = 700

/**
 * save: grava um rascunho (o registro inteiro, como está na tela).
 * failText: o começo do aviso de erro ("Não foi possível salvar o evento.").
 */
export function useDraftSaver<T>(save: (draft: T) => Promise<SaveResult>, failText: string) {
  const showToast = useToast()
  const [status, setStatus] = useState<SaveStatus>('saved')
  const pending = useRef<T | null>(null)
  const timer = useRef<number | null>(null)
  const queue = useRef<Promise<boolean>>(Promise.resolve(true))
  const saveRef = useRef(save)
  saveRef.current = save

  const flush = useCallback((): Promise<boolean> => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    const draft = pending.current
    if (draft === null) return queue.current
    pending.current = null
    setStatus('saving')
    const saving = queue.current.then(async () => {
      const result = await saveRef
        .current(draft)
        .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      if (result.status === 'saved') return true
      // Guarda de novo para tentar outra vez (se ela não mudou nada depois).
      pending.current ??= draft
      showToast(`${failText} ${result.message}`, { tone: 'error' })
      return false
    })
    queue.current = saving
    void saving.then((ok) => {
      // Só muda o aviso se nada novo começou enquanto este salvava.
      if (queue.current === saving && timer.current === null) setStatus(ok ? 'saved' : 'failed')
    })
    return saving
  }, [failText, showToast])

  const change = useCallback(
    (draft: T) => {
      pending.current = draft
      setStatus('saving')
      if (timer.current !== null) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void flush(), DELAY_MS)
    },
    [flush]
  )

  // Fechar a janela salva antes (ver CloseGuard), e sair da tela também.
  useEffect(() => registerOpenText(flush), [flush])
  useEffect(() => () => void flush(), [flush])

  return { change, flush, status }
}
