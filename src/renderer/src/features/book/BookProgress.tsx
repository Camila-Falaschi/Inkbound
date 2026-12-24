import { useState } from 'react'
import type { StructureNode } from '../../../../shared/manuscript'
import { formatNumber, LANGUAGE_NAMES, plural } from '../../lib/format'
import { bookChapters, defaultLabel, firstSceneId } from '../../lib/structure'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useStructure } from '../manuscript/StructureProvider'
import { useOpenBook } from './OpenBookProvider'
import styles from './BookProgress.module.css'

// "Progresso" na Visão geral (design: Overview.dc.html; ajuste 27): uma linha por capítulo,
// com as palavras dele e uma barra. O capítulo mais longo enche a barra; os outros são
// comparados com ele. Clicar no capítulo abre o texto. O estado de cada um (rascunho,
// revisão, final) do design não existe no app.
//
// Os capítulos vêm da mesma estrutura da sidebar, no idioma escolhido no Manuscrito.

/** Quantos capítulos aparecem antes do "Mostrar todos". */
const FIRST_CHAPTERS = 8

export function BookProgress() {
  const { state, language, languages } = useStructure()
  const [showAll, setShowAll] = useState(false)

  let content: React.ReactNode = null // carregando: é rápido, evita piscar uma mensagem
  if (state.status === 'failed') {
    content = <p className={styles.message}>Não foi possível ler os capítulos. {state.message}</p>
  } else if (state.status === 'ok') {
    const chapters = bookChapters(state.nodes)
    const longest = Math.max(1, ...chapters.map((chapter) => chapter.wordCount))
    const shown = showAll ? chapters : chapters.slice(0, FIRST_CHAPTERS)
    content =
      chapters.length === 0 ? (
        <p className={styles.message}>Ainda não há capítulos.</p>
      ) : (
        <>
          <ul className={styles.list}>
            {shown.map((chapter) => (
              <ChapterRow key={chapter.id} chapter={chapter} longest={longest} />
            ))}
          </ul>
          {chapters.length > FIRST_CHAPTERS && (
            <button type="button" className={styles.more} onClick={() => setShowAll((current) => !current)}>
              {showAll ? 'Mostrar menos' : `Mostrar os ${chapters.length} capítulos`}
            </button>
          )}
        </>
      )
  }

  return (
    <section aria-label="Progresso" className={styles.progress}>
      <div className={styles.head}>
        <h2 className={styles.heading}>Progresso</h2>
        {languages.length > 1 && language && <span className={styles.language}>{LANGUAGE_NAMES[language]}</span>}
      </div>
      {content}
    </section>
  )
}

function ChapterRow({ chapter, longest }: { chapter: StructureNode; longest: number }) {
  const { navigate } = useNavigation()
  const { folderName } = useOpenBook()
  const sceneId = firstSceneId([chapter])
  return (
    <li>
      <button
        type="button"
        className={styles.row}
        disabled={!sceneId}
        onClick={() => sceneId && navigate({ name: 'book', folderName, view: 'manuscript', sceneId })}
      >
        <span className={styles.name}>
          {defaultLabel(chapter)}
          {chapter.title && <span className={styles.title}> {chapter.title}</span>}
        </span>
        <span className={styles.bar} aria-hidden="true">
          <span className={styles.fill} style={{ width: `${(chapter.wordCount / longest) * 100}%` }} />
        </span>
        <span className={styles.words}>
          {chapter.wordCount === 0
            ? 'sem texto'
            : `${formatNumber(chapter.wordCount)} ${plural(chapter.wordCount, 'palavra', 'palavras')}`}
        </span>
      </button>
    </li>
  )
}
