import { useId, useState } from 'react'
import { GOLD } from '../../components/BookCover'
import { Button } from '../../components/Button'
import { useToast } from '../../components/Toast'
import { formatDateTime } from '../../lib/format'
import { useLibraryData } from './LibraryDataProvider'
import styles from './LibraryDataScreen.module.css'

// Moldura das telas que usam o banco da biblioteca (Stories Board, Commonplace e Guild):
// título e frase do design e, embaixo, o conteúdo da tela (só quando o banco abriu
// bem). Se o banco estiver danificado, mostra o problema e oferece restaurar a
// cópia de segurança.

interface LibraryDataScreenProps {
  title: string
  /** Frase em itálico embaixo do título, como no design. Não aparece com a faixa (ribbon). */
  tagline?: string
  /** O título dentro da faixa de fita azul-marinho com dourado (Stories Board, V5). */
  ribbon?: boolean
  /** Desenhos presos à página, atrás do conteúdo (Commonplace, ajuste 42): a página fica mais clara e arejada. */
  decoration?: React.ReactNode
  /** Um alto só dela, no lugar do título (Guild, ajuste 43). */
  header?: React.ReactNode
  /** Controles à direita do título. Só com o banco aberto. */
  actions?: React.ReactNode
  /** O conteúdo ocupa o resto da altura da janela, sem rolar (o quadro em páginas). */
  fill?: boolean
  /** O conteúdo da tela (ex.: o mural do Commonplace). */
  children: React.ReactNode
}

export function LibraryDataScreen({ title, tagline, ribbon = false, fill = false, decoration, header, actions, children }: LibraryDataScreenProps) {
  const { state } = useLibraryData()
  const className = [styles.screen, fill ? styles.fill : '', decoration ? styles.airy : ''].filter(Boolean).join(' ')

  if (header) {
    return (
      <div className={styles.guild}>
        {header}
        {state.status === 'ok' ? children : <LibraryDataProblem />}
      </div>
    )
  }

  return (
    <div className={className}>
      {decoration}
      <header className={styles.header}>
        {ribbon ? (
          <RibbonTitle title={title} />
        ) : (
          <div className={styles.heading}>
            <h1 className={styles.title}>{title}</h1>
            {tagline && <p className={styles.tagline}>{tagline}</p>}
          </div>
        )}
        {state.status === 'ok' && actions}
      </header>

      {state.status === 'ok' && children}
      <LibraryDataProblem />
    </div>
  )
}

/** O aviso de que o banco da biblioteca não abriu, com a cópia de segurança quando ele está danificado. */
function LibraryDataProblem() {
  const { state } = useLibraryData()
  if (state.status === 'failed') {
    return (
      <p className={styles.failure} role="alert">
        Não foi possível abrir o Stories Board, o Commonplace e a Guild. {state.message}
      </p>
    )
  }
  if (state.status !== 'damaged') return null
  return <DamagedLibraryData message={state.message} latestCopyAt={state.latestCopyAt} />
}

/**
 * O título numa faixa de fita (design: QuestBoard.dc.html): as pontas recortadas, a
 * faixa azul-marinho com fios dourados e um losango dourado em cima. O texto é HTML
 * por cima do desenho (para o leitor de tela e para a fonte do app).
 */
function RibbonTitle({ title }: { title: string }) {
  const goldId = `ribbon-title-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <div className={styles.ribbon}>
      <svg className={styles.ribbonDrawing} viewBox="0 0 320 80" aria-hidden="true">
        <defs>
          <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
            {GOLD.stops.map((stop, index) => (
              <stop key={stop} offset={GOLD.offsets[index]} stopColor={stop} />
            ))}
          </linearGradient>
        </defs>
        <path className={styles.ribbonTail} d="M4 26 H52 V66 H4 L18 46 Z M316 26 H268 V66 H316 L302 46 Z" />
        <path className={styles.ribbonFold} d="M40 58 L52 66 V58 Z M280 58 L268 66 V58 Z" />
        <rect className={styles.ribbonBand} x="40" y="14" width="240" height="44" rx="2" />
        <path d="M40 17 H280 M40 55 H280" stroke={`url(#${goldId})`} strokeWidth="2.2" />
        <path className={styles.ribbonLine} d="M48 21 H272 M48 51 H272" strokeWidth="0.7" />
        <path d="M160 1 L166 8 L160 15 L154 8 Z" fill={`url(#${goldId})`} />
      </svg>
      <h1 className={styles.ribbonText}>{title}</h1>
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
    showToast(`Stories Board, Commonplace e Guild restaurados a partir da cópia de ${formatDateTime(result.copyCreatedAt)}.`)
  }

  return (
    <section role="alert" className={styles.damaged}>
      <h2 className={styles.damagedTitle}>O arquivo do Stories Board, do Commonplace e da Guild está danificado</h2>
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
