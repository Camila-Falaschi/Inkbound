import { useEffect, useState } from 'react'
import { ACCENTS, type Accent } from '../../../../shared/api'
import { useToast } from '../../components/Toast'
import { applyAccent, useCurrentTheme } from '../../lib/appearance'
import styles from './AppearanceSection.module.css'

// "Aparência" no fim da tela Meus livros (D6): o tema (Claro | Escuro; o Ctrl+Shift+D
// continua valendo) e a cor de destaque (as quatro do design). Vale para o app inteiro
// e fica nas configurações. A cor muda na hora, antes de a configuração ser gravada.

const ACCENT_NAMES: Record<Accent, string> = { green: 'Verde', clay: 'Terracota', blue: 'Azul', ochre: 'Ocre' }

// As cores das bolinhas (as do tema claro do design, para mostrar a cor em si).
const SWATCHES: Record<Accent, string> = { green: '#3f6b5b', clay: '#8a4b3c', blue: '#3d5a80', ochre: '#6b5b2e' }

export function AppearanceSection() {
  const showToast = useToast()
  const theme = useCurrentTheme()
  const [accent, setAccent] = useState<Accent | null>(null)

  useEffect(() => {
    void window.inkbound
      .getAppearance()
      .then((appearance) => setAccent(appearance.accent))
      .catch(() => setAccent('green'))
  }, [])

  async function chooseAccent(next: Accent) {
    const before = accent
    setAccent(next)
    applyAccent(next)
    try {
      await window.inkbound.setAccent(next)
    } catch (error) {
      if (before) {
        setAccent(before)
        applyAccent(before)
      }
      showToast(`Não foi possível guardar a cor. ${String(error)}`, { tone: 'error' })
    }
  }

  return (
    <section aria-labelledby="aparencia" className={styles.section}>
      <h2 id="aparencia" className={styles.title}>
        Aparência
      </h2>
      <div className={styles.row}>
        <span className={styles.label}>Tema</span>
        <div role="group" aria-label="Tema" className={styles.toggle}>
          <button type="button" aria-pressed={theme === 'light'} onClick={() => void window.inkbound.setTheme('light')}>
            Claro
          </button>
          <button type="button" aria-pressed={theme === 'dark'} onClick={() => void window.inkbound.setTheme('dark')}>
            Escuro
          </button>
        </div>
        <span className={styles.hint}>Ctrl+Shift+D troca</span>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>Cor de destaque</span>
        <div role="radiogroup" aria-label="Cor de destaque" className={styles.swatches}>
          {ACCENTS.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={accent === option}
              aria-label={ACCENT_NAMES[option]}
              title={ACCENT_NAMES[option]}
              className={styles.swatch}
              style={{ '--swatch': SWATCHES[option] } as React.CSSProperties}
              onClick={() => void chooseAccent(option)}
            />
          ))}
        </div>
        {accent && <span className={styles.hint}>{ACCENT_NAMES[accent]}</span>}
      </div>
    </section>
  )
}
