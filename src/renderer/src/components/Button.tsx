import styles from './Button.module.css'

// Botão principal do design: 38 px de altura, cantos de 8 px, cor de destaque.
// Regra do design: no máximo um botão principal por tela.
// Outras variantes (secundário, perigo) entram quando alguma tela precisar.
export function Button(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={styles.primary} />
}
