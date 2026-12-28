import banner from './art/banner.svg?raw'
import tools from './art/tools.svg?raw'
import styles from './GuildHeader.module.css'

// O alto da Guild (ajuste 43, design "A mesa de registro", aprovado em 2026-12-28): o céu
// claro, a bandeira alta, o título e o que se usa para registrar alguém (livro, pena, carimbo,
// carteirinha, carta, distintivo e sineta). Os desenhos são arquivos do app, postos direto na
// página para usar as cores dos dois temas (--guild-*).
export function GuildHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.sky} aria-hidden="true" />
      <div className={styles.banner} aria-hidden="true" dangerouslySetInnerHTML={{ __html: banner }} />
      <div className={styles.heading}>
        <h1 className={styles.title}>Guild</h1>
        <p className={styles.tagline}>Os nomes que você coleciona, de onde vêm e o que significam</p>
      </div>
      <div className={styles.tools} aria-hidden="true" dangerouslySetInnerHTML={{ __html: tools }} />
    </header>
  )
}
