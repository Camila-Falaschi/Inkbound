import { useEffect, useState } from 'react'
import type { Accent, Theme } from '../../../shared/api'

// A aparência na tela (D6). A cor de destaque vira o atributo data-accent da página, e o
// tokens.css troca a cor (--color-accent) por ele. O tema não precisa disso: o processo
// principal muda o tema do Chromium, e o CSS acompanha sozinho (prefers-color-scheme).

/** Aplica a cor de destaque na página toda. */
export function applyAccent(accent: Accent): void {
  if (accent === 'green') delete document.documentElement.dataset['accent']
  else document.documentElement.dataset['accent'] = accent
}

/** Ao abrir o app: lê a cor guardada nas configurações e aplica. */
export function useSavedAccent(): void {
  useEffect(() => {
    void window.inkbound
      .getAppearance()
      .then((appearance) => applyAccent(appearance.accent))
      .catch(() => {}) // sem a configuração, fica a cor de sempre
  }, [])
}

/** O tema que está valendo agora (acompanha o Ctrl+Shift+D e a escolha na Aparência). */
export function useCurrentTheme(): Theme {
  const query = '(prefers-color-scheme: dark)'
  const [theme, setTheme] = useState<Theme>(() => (window.matchMedia(query).matches ? 'dark' : 'light'))
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setTheme(media.matches ? 'dark' : 'light')
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return theme
}
