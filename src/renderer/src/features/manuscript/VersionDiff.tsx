import type { Comparison, DiffPart, ParagraphDiff } from '../../lib/diff'
import styles from './VersionDiff.module.css'

// A diferença entre duas versões, na folha (design: VersionHistory.dc.html).
// O que saiu aparece riscado; o que entrou, com fundo verde. Só o texto: negrito,
// itálico e sublinhado não entram na comparação.
// - Em linha: uma folha só, com as duas coisas no lugar.
// - Lado a lado: a versão antiga à esquerda e a nova à direita, linha a linha.

export type DiffLayout = 'inline' | 'side'

interface VersionDiffProps {
  comparison: Comparison
  layout: DiffLayout
  /** Nomes da versão antiga e da nova, em cima das colunas do lado a lado. */
  labels: [string, string]
}

export function VersionDiff({ comparison, layout, labels }: VersionDiffProps) {
  if (layout === 'inline') {
    return (
      <div className={styles.text}>
        {comparison.paragraphs.map((paragraph, index) => (
          <InlineParagraph key={index} paragraph={paragraph} />
        ))}
      </div>
    )
  }
  // Uma linha da grade por parágrafo: assim o parágrafo igual fica na mesma altura dos dois lados.
  return (
    <div className={`${styles.text} ${styles.side}`}>
      <div className={styles.columnLabel}>{labels[0]}</div>
      <div className={styles.columnLabel}>{labels[1]}</div>
      {comparison.paragraphs.map((paragraph, index) => (
        <SideRow key={index} paragraph={paragraph} />
      ))}
    </div>
  )
}

function InlineParagraph({ paragraph }: { paragraph: ParagraphDiff }) {
  switch (paragraph.kind) {
    case 'same':
      return <p>{paragraph.text}</p>
    case 'removed':
      return (
        <p>
          <del className={styles.removed}>{paragraph.text}</del>
        </p>
      )
    case 'added':
      return (
        <p>
          <ins className={styles.added}>{paragraph.text}</ins>
        </p>
      )
    case 'changed':
      return <p>{paragraph.parts.map((part, index) => <Part key={index} part={part} />)}</p>
  }
}

function SideRow({ paragraph }: { paragraph: ParagraphDiff }) {
  let before: React.ReactNode = null
  let after: React.ReactNode = null
  switch (paragraph.kind) {
    case 'same':
      before = paragraph.text
      after = paragraph.text
      break
    case 'removed':
      before = <del className={styles.removed}>{paragraph.text}</del>
      break
    case 'added':
      after = <ins className={styles.added}>{paragraph.text}</ins>
      break
    case 'changed':
      // À esquerda, o que ficou e o que saiu; à direita, o que ficou e o que entrou.
      before = paragraph.parts.filter((part) => part.kind !== 'added').map((part, index) => <Part key={index} part={part} />)
      after = paragraph.parts.filter((part) => part.kind !== 'removed').map((part, index) => <Part key={index} part={part} />)
      break
  }
  return (
    <>
      <p className={styles.cell}>{before}</p>
      <p className={styles.cell}>{after}</p>
    </>
  )
}

function Part({ part }: { part: DiffPart<string> }) {
  if (part.kind === 'removed') return <del className={styles.removed}>{part.value}</del>
  if (part.kind === 'added') return <ins className={styles.added}>{part.value}</ins>
  return <>{part.value}</>
}

/** "Entrou" e "Saiu", com as mesmas marcas do texto. */
export function DiffLegend() {
  return (
    <span className={styles.legend}>
      <ins className={styles.added}>Entrou</ins>
      <del className={styles.removed}>Saiu</del>
    </span>
  )
}
