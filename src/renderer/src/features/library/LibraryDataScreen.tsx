import { useState } from 'react'
import { Button } from '../../components/Button'
import { useToast } from '../../components/Toast'
import { formatDateTime } from '../../lib/format'
import { useLibraryData } from './LibraryDataProvider'
import styles from './LibraryDataScreen.module.css'

// Moldura das telas que usam o banco da biblioteca (Stories Board e Commonplace):
// título e frase do design e, embaixo, o conteúdo da tela (só quando o banco abriu
// bem). Se o banco estiver danificado, mostra o problema e oferece restaurar a
// cópia de segurança.

interface LibraryDataScreenProps {
  title: string
  /** Frase em itálico embaixo do título, como no design. */
  tagline: string
  /** Controles à direita do título (ex.: as abas Mural | Leitura). Só com o banco aberto. */
  actions?: React.ReactNode
  /** O conteúdo da tela (ex.: o mural do Commonplace). */
  children: React.ReactNode
}

export function LibraryDataScreen({ title, tagline, actions, children }: LibraryDataScreenProps) {
  const { state } = useLibraryData()

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.tagline}>{tagline}</p>
        </div>
        {state.status === 'ok' && actions}
      </header>

      {state.status === 'ok' && children}
      {state.status === 'failed' && (
        <p className={styles.failure} role="alert">
          Não foi possível abrir o Stories Board e o Commonplace. {state.message}
        </p>
      )}
      {state.status === 'damaged' && <DamagedLibraryData message={state.message} latestCopyAt={state.latestCopyAt} />}
    </div>
  )
}

/** Aviso de tela vazia, num cartão tracejado: "Ainda não há fragmentos." */
export function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className={styles.empty}>{children}</p>
}

// Banco danificado: como num livro, oferece trocar pela cópia de segurança mais
// recente. O arquivo danificado não é apagado: fica guardado em .seguranca.
function DamagedLibraryData({ message, latestCopyAt }: { message: string; latestCopyAt: string | null }) {
  const { reload } = useLibraryData()
  const showToast = useToast()
  const [restoring, setRestoring] = useState(false)

  async function restore() {
    setRestoring(true)
    const result = await window.inkbound.restoreLibraryData()
    setRestoring(false)
    if (result.status === 'failed') {
      showToast(`Não foi possível restaurar. ${result.message}`, { tone: 'error' })
      return
    }
    await reload()
    showToast(`Stories Board e Commonplace restaurados a partir da cópia de ${formatDateTime(result.copyCreatedAt)}.`)
  }

  return (
    <section role="alert" className={styles.damaged}>
      <h2 className={styles.damagedTitle}>O arquivo do Stories Board e do Commonplace está danificado</h2>
      <p>{message}</p>
      {latestCopyAt ? (
        <>
          <p>
            Existe uma cópia de segurança automática dele, de <strong>{formatDateTime(latestCopyAt)}</strong>.
            Restaurar troca o arquivo atual por ela; o arquivo danificado fica guardado na pasta{' '}
            <code>.biblioteca\.seguranca</code>.
          </p>
          <Button onClick={() => void restore()} disabled={restoring}>
            {restoring ? 'Restaurando…' : 'Restaurar a cópia de segurança'}
          </Button>
        </>
      ) : (
        <p>
          Não há cópia de segurança automática. Se você tiver um backup no HD externo, copie de lá a pasta{' '}
          <code>Livros\.biblioteca</code> para a biblioteca, com o Inkbound fechado.
        </p>
      )}
    </section>
  )
}
