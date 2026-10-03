import { useEffect } from 'react'

// Ctrl+Shift+D alterna entre tema claro e escuro (atalho definido no design).
// A tela só avisa o processo principal; quem troca o tema é ele (ver src/main/theme.ts).
export function useThemeShortcut(): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey && event.shiftKey && event.code === 'KeyD') {
        event.preventDefault()
        void window.inkbound.toggleTheme()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
