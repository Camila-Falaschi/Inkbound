import { TitleBar } from './TitleBar'
import styles from './AppShell.module.css'

interface AppShellProps {
  /** Texto ao lado do nome do app na barra de título (ex.: "Biblioteca"). */
  title: string
  /** Sidebar da esquerda. Muda conforme a área: biblioteca ou livro aberto. */
  sidebar: React.ReactNode
  /** Painel contextual da direita (300 px). Só aparece quando há algo para mostrar. */
  panel?: React.ReactNode
  /** Conteúdo da área central. */
  children: React.ReactNode
  /** Tela de escrita (Manuscrito, Brainstorm): sem a textura de papel no fundo. */
  writing?: boolean
}

// Esqueleto comum a todas as telas do design:
// barra de título em cima; sidebar, área central e painel lado a lado.
export function AppShell({ title, sidebar, panel, children, writing = false }: AppShellProps) {
  return (
    <div className={styles.shell}>
      <TitleBar subtitle={title} />
      <div className={styles.body}>
        {sidebar}
        <main className={writing ? styles.main : `${styles.main} ${styles.textured}`}>{children}</main>
        {panel && (
          <aside aria-label="Contexto" className={styles.panel}>
            {panel}
          </aside>
        )}
      </div>
    </div>
  )
}
