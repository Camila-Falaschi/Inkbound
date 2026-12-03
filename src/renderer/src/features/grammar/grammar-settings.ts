import { useSyncExternalStore } from 'react'
import { readFlag, writeFlag } from '../../lib/preferences'

// As escolhas do corretor que valem para todas as folhas abertas (G2). No lado a lado há
// duas folhas (uma por idioma), e um botão só serve as duas:
// - "Revisar enquanto escrevo": ligado por padrão; lembrado entre uma abertura e outra.
// - "Revisar tudo": um aviso para as folhas abertas revisarem o texto inteiro agora.

const AUTO_KEY = 'grammarWhileWriting'

let auto = readFlag(AUTO_KEY, true)
const autoListeners = new Set<() => void>()

export function setGrammarAuto(value: boolean): void {
  if (value === auto) return
  auto = value
  writeFlag(AUTO_KEY, value)
  for (const listener of autoListeners) listener()
}

/** "Revisar enquanto escrevo" está ligado? Redesenha quem usa quando muda. */
export function useGrammarAuto(): boolean {
  return useSyncExternalStore(
    (listener) => {
      autoListeners.add(listener)
      return () => autoListeners.delete(listener)
    },
    () => auto
  )
}

const reviewListeners = new Set<() => void>()

/** "Revisar tudo": as folhas abertas revisam o texto inteiro agora. */
export function requestReviewAll(): void {
  for (const listener of reviewListeners) listener()
}

/** Uma folha passa a ouvir o "Revisar tudo". Devolve a função que para de ouvir. */
export function onReviewAll(listener: () => void): () => void {
  reviewListeners.add(listener)
  return () => {
    reviewListeners.delete(listener)
  }
}
