import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { AlertIcon, CheckIcon } from './icons'
import styles from './Toast.module.css'

// Aviso flutuante no rodapé (design: States.dc.html, "Comment added" e "Delete").
// Uso: const showToast = useToast()
//      showToast('Livro criado.')
//      showToast('Livro na lixeira.', { action: { label: 'Desfazer', onClick: desfazer } })
//      showToast('Não foi possível desfazer.', { tone: 'error' })
// Some sozinho depois de alguns segundos. Um aviso novo substitui o anterior.

export interface ToastOptions {
  /** Um botão dentro do aviso (ex.: Desfazer). */
  action?: { label: string; onClick: () => void }
  /** "error" troca o ícone de "certo" pelo de alerta. */
  tone?: 'success' | 'error'
}

type ShowToast = (message: string, options?: ToastOptions) => void

const DURATION_MS = 4000
// Com um botão (ex.: Desfazer), o aviso fica mais tempo, para dar tempo de clicar.
const DURATION_WITH_ACTION_MS = 8000

const ToastContext = createContext<ShowToast>(() => {})

interface Toast extends ToastOptions {
  id: number // muda a cada aviso, para o tempo reiniciar mesmo se a mensagem for igual
  message: string
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)

  const showToast = useCallback<ShowToast>((message, options) => {
    setToast({ id: Date.now(), message, ...options })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.action ? DURATION_WITH_ACTION_MS : DURATION_MS)
    return () => clearTimeout(timer)
  }, [toast])

  const action = toast?.action

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {/* role="status": leitores de tela anunciam a mensagem quando ela aparece. */}
      <div role="status" aria-live="polite" className={styles.region}>
        {toast && (
          <div key={toast.id} className={styles.toast}>
            {toast.tone === 'error' ? (
              <span className={styles.errorIcon}>
                <AlertIcon size={14} />
              </span>
            ) : (
              !action && (
                <span className={styles.icon}>
                  <CheckIcon size={14} />
                </span>
              )
            )}
            {toast.message}
            {action && (
              <button
                type="button"
                className={styles.action}
                onClick={() => {
                  setToast(null)
                  action.onClick()
                }}
              >
                {action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ShowToast {
  return useContext(ToastContext)
}
