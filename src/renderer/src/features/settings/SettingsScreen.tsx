import { AppearanceSection } from './AppearanceSection'
import { AuthorSection } from './AuthorSection'
import { GrammarSection } from './GrammarSection'
import styles from './Settings.module.css'

// Tela "Configurações", aberta pela engrenagem do trilho (V3): o nome do autor (ajuste 5),
// a Aparência (D6) e o Corretor gramatical (G1).
export function SettingsScreen() {
  return (
    <div className={styles.screen}>
      <div className={styles.heading}>
        <h1 className={styles.pageTitle}>Configurações</h1>
        <p className={styles.tagline}>Valem para o app inteiro, em todos os livros.</p>
      </div>
      {/* O nome do autor: um só para todos os livros. */}
      <AuthorSection />
      {/* O tema e a cor de destaque do app. */}
      <AppearanceSection />
      {/* O corretor gramatical: instalado? ligado? e um teste. */}
      <GrammarSection />
    </div>
  )
}
