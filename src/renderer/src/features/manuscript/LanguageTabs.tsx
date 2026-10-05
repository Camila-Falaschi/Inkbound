import { useEffect } from 'react'
import { LANGUAGE_NAMES } from '../../lib/format'
import { useStructure } from './StructureProvider'
import styles from './LanguageTabs.module.css'

// Abas Português | English no topo do Manuscrito (design: Main.dc.html).
// Só aparecem em livros com os dois idiomas. As versões são independentes:
// trocar de aba mostra o outro texto, nada é traduzido.
export function LanguageTabs() {
  const { language, languages, setLanguage } = useStructure()
  if (languages.length < 2) return null

  return (
    <div role="group" aria-label="Idioma do texto" className={styles.tabs}>
      {languages.map((option) => (
        <button
          key={option}
          type="button"
          className={styles.tab}
          aria-pressed={option === language}
          title="Ctrl+Shift+L troca o idioma"
          onClick={() => setLanguage(option)}
        >
          {LANGUAGE_NAMES[option]}
        </button>
      ))}
    </div>
  )
}

// Ctrl+Shift+L troca entre os dois idiomas do livro (atalho do design).
// Vale em qualquer tela do livro: a árvore da sidebar também segue o idioma.
export function useLanguageShortcut(): void {
  const { language, languages, setLanguage } = useStructure()

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey && event.shiftKey && !event.altKey && event.code === 'KeyL') {
        event.preventDefault()
        const other = languages.find((option) => option !== language)
        if (other) setLanguage(other)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [language, languages, setLanguage])
}
