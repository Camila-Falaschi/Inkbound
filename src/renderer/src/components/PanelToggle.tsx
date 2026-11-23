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
      aria-label={label}
      title={pressed ? titles.on : titles.off}
      onClick={onToggle}
    >
      {icon}
      {/* Numa barra estreita, só o ícone fica (ver o CSS); o nome continua na dica. */}
      <span className={styles.label}>{label}</span>
    </button>
  )
}
