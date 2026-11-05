import { docWordCount } from '../../../../shared/rich-text'
import { BrainstormIcon, CloseIcon, LockIcon } from '../../components/icons'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { useStructure } from '../manuscript/StructureProvider'
import { ReadOnlyText } from '../manuscript/TextParts'
import { useBrainstormText } from './useBrainstormText'
import styles from './BrainstormPanel.module.css'

// O Brainstorm ao lado do manuscrito (design: EarlierVersion.dc.html, onde ele se
// chamava "versão anterior"). Serve para consultar e reaproveitar enquanto se
// escreve, então aqui o texto é só leitura (dá para selecionar e copiar). Para
// escrever nele, "Abrir para editar" leva à página do Brainstorm (BrainstormScreen).
// O seletor de capítulo do design não se aplica: o Brainstorm é uma página só.

/** Botão "Brainstorm" na barra do manuscrito: mostra ou esconde o painel. */
export function BrainstormToggle() {
  const { brainstormOpen, setBrainstormOpen } = useStructure()
  return (
    <button
      type="button"
      className={styles.toggle}
      aria-pressed={brainstormOpen}
      title={brainstormOpen ? 'Fechar o Brainstorm' : 'Ver o Brainstorm ao lado do texto (só leitura)'}
      onClick={() => setBrainstormOpen(!brainstormOpen)}
    >
      <BrainstormIcon size={14} />
      Brainstorm
    </button>
  )
}

/**
 * O painel com o texto do Brainstorm. O texto é lido quando o painel aparece.
 * Quem usa deve deixá-lo fora da página da cena (ver ManuscriptScreen), para que
 * trocar de capítulo não o recarregue nem perca a rolagem dele.
 */
export function BrainstormPanel({ className }: { className?: string }) {
  const { folderName } = useOpenBook()
  const { languages, setBrainstormOpen } = useStructure()
  const { navigate } = useNavigation()
  const text = useBrainstormText(folderName)

  let content: React.ReactNode = null // carregando: é rápido
  if (text.status === 'failed') {
    content = (
      <p className={styles.error} role="alert">
        Não foi possível abrir o Brainstorm. {text.message}
      </p>
    )
  } else if (text.status === 'ok') {
    content =
      !text.doc || docWordCount(text.doc) === 0 ? (
        <p className={styles.note}>O Brainstorm deste livro ainda está vazio. Para escrever nele, use “Abrir para editar”.</p>
      ) : (
        // O Brainstorm não tem idioma; para o navegador (lang), vale o primeiro idioma do livro.
        <ReadOnlyText
          doc={text.doc}
          label="Texto do Brainstorm (só leitura)"
          lang={languages[0]}
          className={styles.text}
        />
      )
  }

  return (
    <section className={className ? `${styles.panel} ${className}` : styles.panel} aria-label="Brainstorm (só leitura)">
      <header className={styles.header}>
        <span className={styles.title}>Brainstorm</span>
        <span className={styles.actions}>
          <span className={styles.readOnly}>
            <LockIcon size={11} />
            Só leitura
          </span>
          <button
            type="button"
            className={styles.textButton}
            onClick={() => navigate({ name: 'book', folderName, view: 'brainstorm' })}
          >
            Abrir para editar
          </button>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Fechar o Brainstorm"
            title="Fechar o Brainstorm"
            onClick={() => setBrainstormOpen(false)}
          >
            <CloseIcon size={12} />
          </button>
        </span>
      </header>
      <div className={styles.scroll}>{content}</div>
    </section>
  )
}
