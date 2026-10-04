import { Fragment } from 'react'
import type { StructureNode } from '../../../../shared/manuscript'
import { Button } from '../../components/Button'
import { defaultLabel, findPath } from '../../lib/structure'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { useStructure } from './StructureProvider'
import styles from './ManuscriptScreen.module.css'

// Manuscrito (design: Main.dc.html). Por enquanto mostra só onde a pessoa está
// (parte / capítulo / cena) numa folha vazia: o editor de texto é o passo 11.
export function ManuscriptScreen({ sceneId }: { sceneId: string | null }) {
  const { state: bookState } = useOpenBook()
  const structure = useStructure()
  const { state } = structure

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />
  if (state.status === 'loading') return null // é rápido; evita piscar uma tela vazia
  if (state.status === 'failed') {
    return (
      <Notice title="Não foi possível ler a estrutura do livro">
        <p>{state.message}</p>
      </Notice>
    )
  }

  if (state.nodes.length === 0) {
    return (
      <Notice title="Este livro ainda não tem capítulos">
        <p>O texto do livro fica nas cenas, dentro dos capítulos. O primeiro capítulo já vem com uma cena.</p>
        <Button onClick={() => void structure.addChapter(null)}>Criar o primeiro capítulo</Button>
      </Notice>
    )
  }

  const path = sceneId ? findPath(state.nodes, sceneId) : null
  if (!path) {
    return (
      <Notice title={sceneId ? 'Esta cena não está mais na estrutura' : 'Nenhuma cena aberta'}>
        <p>Escolha uma cena na ESTRUTURA, à esquerda.</p>
      </Notice>
    )
  }

  return <ScenePage path={path} />
}

function ScenePage({ path }: { path: StructureNode[] }) {
  const chapter = path.find((node) => node.kind === 'chapter')
  const scene = path[path.length - 1]!

  return (
    <div className={styles.screen}>
      {/* Onde a pessoa está, como no design: "Parte I / Capítulo 1 / Cena 1". */}
      <nav aria-label="Você está em" className={styles.topBar}>
        {path.map((node, index) => (
          <Fragment key={node.id}>
            {index > 0 && <span aria-hidden="true">/</span>}
            <span className={index === path.length - 1 ? styles.here : undefined}>{defaultLabel(node)}</span>
          </Fragment>
        ))}
      </nav>

      <div className={styles.paperArea}>
        <article className={styles.paper}>
          {chapter && <div className={styles.chapterLabel}>CAPÍTULO {chapter.number}</div>}
          {chapter?.title && <h1 className={styles.chapterTitle}>{chapter.title}</h1>}
          <p className={styles.sceneTitle}>
            {scene.title ? `${defaultLabel(scene)} · ${scene.title}` : defaultLabel(scene)}
          </p>
          <p className={styles.placeholder}>O editor de texto chega na próxima etapa.</p>
        </article>
      </div>
    </div>
  )
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={styles.noticeScreen}>
      <section className={styles.notice}>
        <h1 className={styles.noticeTitle}>{title}</h1>
        {children}
      </section>
    </div>
  )
}
