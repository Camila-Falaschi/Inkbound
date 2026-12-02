import { avatarColor, initialOf } from './people'
import styles from './Avatar.module.css'

// O retrato do personagem: a imagem escolhida (D7), centralizada no círculo, ou o
// círculo com a inicial. A cor do círculo sai do id: cada personagem fica sempre com a
// mesma, entre as cinco do tema.
export function Avatar({
  id,
  name,
  size,
  portrait = null
}: {
  id: string
  name: string
  size: 'tiny' | 'small' | 'medium' | 'large'
  /** A imagem do retrato (data URL), ou null para a inicial. */
  portrait?: string | null
}) {
  const color = avatarColor(id)
  return (
    <span
      className={styles[size]}
      style={
        {
          '--avatar-bg': `var(--color-avatar-${color}-bg)`,
          '--avatar-text': `var(--color-avatar-${color}-text)`
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      {portrait ? <img className={styles.image} src={portrait} alt="" draggable={false} /> : initialOf(name)}
    </span>
  )
}
