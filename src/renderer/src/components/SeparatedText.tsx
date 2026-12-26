import { separatedParts } from '../../../shared/separator-text'
import styles from './SeparatedText.module.css'

// Um texto simples, com a fileira de traços que separa ideias mostrada como um fio de ponta
// a ponta (ajuste 36). Fica dentro de um elemento que mantém as quebras de linha
// (white-space: pre-line ou pre-wrap).
export function SeparatedText({ text }: { text: string }) {
  return separatedParts(text).map((part, index) =>
    part === null ? <span key={index} role="separator" className={styles.line} /> : <span key={index}>{part}</span>
  )
}
