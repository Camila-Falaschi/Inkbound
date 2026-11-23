import { useCallback, useEffect, useRef, useState } from 'react'
import type { BookCharacter, CharacterInput } from '../../../../shared/characters'
import { useToast } from '../../components/Toast'
import { registerOpenText } from '../manuscript/open-text'

// O salvamento automático da ficha de um personagem.
// - change: a ficha mudou. Salva 0,7 s depois da última mudança (enquanto ela digita,
//   espera; uma pausa curta basta).
// - flush: salva já o que estiver esperando (ao trocar de personagem, criar, excluir,
//   sair da tela ou fechar a janela). Devolve se deu certo.
// Os salvamentos vão um depois do outro, nunca dois ao mesmo tempo. Se um falhar, a
// ficha continua na tela e a próxima mudança (ou o próximo flush) tenta de novo.

export type SaveStatus = 'saved' | 'saving' | 'failed'

const DELAY_MS = 700

export function useCharacterSaver(folderName: string) {
  const showToast = useToast()
  const [status, setStatus] = useState<SaveStatus>('saved')
  const pending = useRef<BookCharacter | null>(null)
  const timer = useRef<number | null>(null)
  const queue = useRef<Promise<boolean>>(Promise.resolve(true))

  const flush = useCallback((): Promise<boolean> => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    const draft = pending.current
    if (!draft) return queue.current
    pending.current = null
    setStatus('saving')
    const saving = queue.current.then(async () => {
      const result = await window.inkbound
        .saveCharacter(folderName, draft.id, toInput(draft))
        .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      if (result.status === 'saved') return true
      // Guarda de novo para tentar outra vez (se ela não mudou nada depois).
      pending.current ??= draft
      showToast(`Não foi possível salvar o personagem. ${result.message}`, { tone: 'error' })
      return false
    })
    queue.current = saving
    void saving.then((ok) => {
      // Só muda o aviso se nada novo começou enquanto este salvava.
      if (queue.current === saving && timer.current === null) setStatus(ok ? 'saved' : 'failed')
    })
    return saving
  }, [folderName, showToast])

  const change = useCallback(
    (draft: BookCharacter) => {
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

function toInput(character: BookCharacter): CharacterInput {
  const { name, role, summary, aliases, main, fields, notes } = character
  return { name, role, summary, aliases, main, fields, notes }
}
