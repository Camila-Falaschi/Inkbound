import styles from './Button.module.css'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * primary: cor de destaque. Regra do design: no máximo um por tela.
   * secondary: só contorno, para ações de apoio (ex.: Cancelar).
   * danger: vermelho, para confirmar algo destrutivo (ex.: Mover para a lixeira).
   */
  variant?: 'primary' | 'secondary' | 'danger'
}

// Botão do design: 38 px de altura, cantos de 8 px.
export function Button({ variant = 'primary', ...props }: ButtonProps) {
  return <button type="button" {...props} className={styles[variant]} />
}
