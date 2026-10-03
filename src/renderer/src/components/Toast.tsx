import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { CheckIcon } from './icons'
import styles from './Toast.module.css'

// Aviso flutuante no rodapé (design: States.dc.html, "Comment added").
// Uso: const showToast = useToast(); showToast('Livro criado.')
// Some sozinho depois de alguns segundos. Um aviso novo substitui o anterior.

const TOAST_DURATION_MS = 4000

const ToastContext = createContext<(message: string) => void>(() => {})

export function ToastProvider({ children }: { children: React.ReactNode }) {
  // "id" muda a cada aviso, para o tempo reiniciar mesmo se a mensagem for igual.
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now(), message })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_DURATION_MS)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {/* role="status": leitores de tela anunciam a mensagem quando ela aparece. */}
      <div role="status" aria-live="polite" className={styles.region}>
        {toast && (
          <div key={toast.id} className={styles.toast}>
            <span className={styles.icon}>
              <CheckIcon size={14} />
            </span>
            {toast.message}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): (message: string) => void {
  return useContext(ToastContext)
}
