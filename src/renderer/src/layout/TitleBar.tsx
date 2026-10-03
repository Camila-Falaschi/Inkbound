import { LogoIcon } from '../components/icons'
import styles from './TitleBar.module.css'

// Barra de título do app (36 px). Os botões minimizar/maximizar/fechar
// não estão aqui: são os nativos do Windows, desenhados pelo próprio
// sistema por cima do canto direito (titleBarOverlay, em src/main/index.ts).
export function TitleBar({ subtitle }: { subtitle: string }) {
  return (
    <header className={styles.bar}>
      <span className={styles.logo}>
        <LogoIcon />
      </span>
      <span className={styles.name}>Inkbound</span>
      <span>{subtitle}</span>
    </header>
  )
}
