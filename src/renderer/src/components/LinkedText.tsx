import { splitLinks } from '../../../shared/links'
import { useToast } from './Toast'
import styles from './LinkedText.module.css'

// Um texto simples com os links clicáveis (ajuste 29). O clique abre o site no navegador
// dela, fora do Inkbound: o app continua sem carregar nada da internet. O endereço aparece
// inteiro, como ela escreveu, para saber aonde vai.
export function LinkedText({ text }: { text: string }) {
  const showToast = useToast()

  async function open(url: string) {
    const opened = await window.inkbound.openLink(url).catch(() => false)
    if (!opened) showToast('Não foi possível abrir o link no navegador.', { tone: 'error' })
  }

  return splitLinks(text).map((piece, index) => {
    const { url } = piece
    if (!url) return piece.text
    return (
      <a
        key={index}
        href={url}
        className={styles.link}
        title="Abrir no navegador"
        onClick={(event) => {
          event.preventDefault()
          void open(url)
        }}
      >
        {piece.text}
      </a>
    )
  })
}
