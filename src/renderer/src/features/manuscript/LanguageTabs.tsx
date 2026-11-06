import { useEffect } from 'react'
import { LANGUAGE_NAMES } from '../../lib/format'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useStructure } from './StructureProvider'
import styles from './LanguageTabs.module.css'

// Abas Português | English | Lado a lado no topo do Manuscrito (design: Main.dc.html
// e Bilingual.dc.html). Só aparecem em livros com os dois idiomas. As versões são
// independentes: trocar de aba mostra o outro texto, nada é traduzido.
// Fora do Manuscrito (na tela de Comentários), withSideBySide={false}: só os idiomas,
// e trocar não mexe no lado a lado do Manuscrito.
export function LanguageTabs({ withSideBySide = true }: { withSideBySide?: boolean }) {
  const { language, languages, setLanguage, sideBySide, setSideBySide } = useStructure()
  if (languages.length < 2) return null
  const splitPressed = withSideBySide && sideBySide

  return (
    <div role="group" aria-label="Idioma do texto" className={styles.tabs}>
      {languages.map((option) => (
        <button
          key={option}
          type="button"
          className={styles.tab}
          aria-pressed={!splitPressed && option === language}
          title="Ctrl+Shift+L troca o idioma"
          onClick={() => {
            setLanguage(option)
            if (withSideBySide) setSideBySide(false)
          }}
        >
          {LANGUAGE_NAMES[option]}
        </button>
      ))}
      {withSideBySide && (
        <button
          type="button"
          className={styles.tab}
          aria-pressed={sideBySide}
          title="As duas versões, uma ao lado da outra"
          onClick={() => setSideBySide(true)}
        >
          Lado a lado
        </button>
      )}
    </div>
  )
}

// Ctrl+Shift+L troca entre os dois idiomas do livro (atalho do design).
// Vale em qualquer tela do livro: a árvore da sidebar também segue o idioma.
// Com o lado a lado na tela, quem cuida do atalho é o SplitView (leva o cursor
// para a outra coluna).
export function useLanguageShortcut(): void {
  const { language, languages, setLanguage, sideBySide } = useStructure()
  const { route } = useNavigation()
  const splitShowing = sideBySide && route.name === 'book' && route.view === 'manuscript'

  useEffect(() => {
    if (splitShowing) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey && event.shiftKey && !event.altKey && event.code === 'KeyL') {
        event.preventDefault()
        const other = languages.find((option) => option !== language)
        if (other) setLanguage(other)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [language, languages, setLanguage, splitShowing])
}
