import styles from './PanelToggle.module.css'

// Botão que mostra ou esconde um painel ao lado do texto ("Brainstorm",
// "Commonplace"), na barra de cima dos editores. Como o "Earlier version" do design
// (EarlierVersion.dc.html): borda fina; ligado, na cor de destaque.

interface PanelToggleProps {
  icon: React.ReactNode
  label: string
  pressed: boolean
  /** Dica ao parar o mouse em cima (ligado e desligado). */
  titles: { on: string; off: string }
  onToggle(): void
}

export function PanelToggle({ icon, label, pressed, titles, onToggle }: PanelToggleProps) {
  return (
    <button
      type="button"
      className={styles.toggle}
      aria-pressed={pressed}
      title={pressed ? titles.on : titles.off}
      onClick={onToggle}
    >
      {icon}
      {label}
    </button>
  )
}
