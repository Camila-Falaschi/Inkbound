import { avatarColor, initialOf } from './people'
import styles from './Avatar.module.css'

// O círculo com a inicial do personagem (o retrato, por enquanto). A cor sai do id:
// cada personagem fica sempre com a mesma, entre as cinco do tema.
export function Avatar({ id, name, size }: { id: string; name: string; size: 'tiny' | 'small' | 'medium' | 'large' }) {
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
      {initialOf(name)}
    </span>
  )
}
