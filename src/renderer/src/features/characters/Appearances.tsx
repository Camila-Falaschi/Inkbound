import { useEffect, useRef, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { ChapterAppearance } from '../../../../shared/characters'
import { LANGUAGE_NAMES } from '../../lib/format'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { afterPendingSaves } from '../manuscript/open-text'
import { useStructure } from '../manuscript/StructureProvider'
import { appearanceSummary } from './people'
import styles from './CharacterPage.module.css'

// "Aparições" na ficha (design: a parte "Timeline" de Characters.dc.html): em quais
// capítulos o nome ou um apelido aparece, no idioma escolhido do livro. A conta é
// feita no main (ver appearances.ts) e refeita quando o nome ou os apelidos mudam.

export type AppearancesState =
  | { status: 'loading' }
  | { status: 'ok'; chapters: ChapterAppearance[] }
  | { status: 'failed'; message: string }
type State = AppearancesState

/**
 * Pede a conta ao main; ao mudar os nomes, espera uma pausa curta antes de pedir de
 * novo. Também usado no painel de personagens ao lado do manuscrito.
 */
export function useAppearances(folderName: string, language: Language | null, names: string[]): State {
  const [state, setState] = useState<State>({ status: 'loading' })
  const first = useRef(true)
  const key = JSON.stringify(names)

  useEffect(() => {
    if (!language) return
    let current = true
    const delay = first.current ? 0 : 600
    first.current = false
    const timer = window.setTimeout(() => {
      void afterPendingSaves()
        .then(() => window.inkbound.findAppearances(folderName, language, JSON.parse(key) as string[]))
        .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
        .then((result) => {
          if (current) setState(result.status === 'ok' ? { status: 'ok', chapters: result.chapters } : result)
        })
    }, delay)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [folderName, language, key])

  return state
}

/**
 * names: o nome e os apelidos. action: um link no canto do título ("Linha do tempo da
 * Luna →"). subject: de quem é a ficha, para o aviso sem nome ("o lugar").
 */
export function Appearances({
  names,
  action,
  subject = 'o personagem'
}: {
  names: string[]
  action?: React.ReactNode
  subject?: string
}) {
  const { folderName } = useOpenBook()
  const { language } = useStructure()
  const { navigate } = useNavigation()
  const named = names.some((name) => name.trim() !== '')
  const state = useAppearances(folderName, language, names.map((name) => name.trim()).filter((name) => name !== ''))

  const open = (chapter: ChapterAppearance) => {
    if (chapter.sceneId) navigate({ name: 'book', folderName, view: 'manuscript', sceneId: chapter.sceneId })
  }
  const label = (chapter: ChapterAppearance) => `Capítulo ${chapter.number}`

  let content: React.ReactNode = null
  if (!named) {
    content = <p className={styles.appearNote}>Escreva o nome para ver onde {subject} aparece.</p>
  } else if (state.status === 'failed') {
    content = <p className={styles.appearError}>Não foi possível procurar no texto. {state.message}</p>
  } else if (state.status === 'ok') {
    const summary = appearanceSummary(state.chapters)
    if (state.chapters.length === 0) {
      content = <p className={styles.appearNote}>O livro ainda não tem capítulos.</p>
    } else if (!summary) {
      content = <p className={styles.appearNote}>Ainda não aparece no texto.</p>
    } else {
      const total = state.chapters.length
      content = (
        <div className={styles.appearBox}>
          <div className={styles.appearEnds}>
            <span>
              <span className={styles.appearMuted}>Primeira aparição</span>{' '}
              <button type="button" className={styles.appearLink} onClick={() => open(summary.first)}>
                {label(summary.first)}
              </button>
            </span>
            <span>
              <span className={styles.appearMuted}>Última aparição</span>{' '}
              <button type="button" className={styles.appearLink} onClick={() => open(summary.last)}>
                {label(summary.last)}
              </button>
            </span>
          </div>
          {/* Um quadradinho por capítulo, pintado onde o personagem aparece. Clicar abre o capítulo. */}
          <div
            className={styles.appearBar}
            style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
            aria-label={`Aparece em ${summary.count} de ${total} capítulos`}
          >
            {state.chapters.map((chapter) => {
              const name = chapter.title ? `${label(chapter)} · ${chapter.title}` : label(chapter)
              return (
                <button
                  key={chapter.chapterId}
                  type="button"
                  className={styles.appearCell}
                  data-appears={chapter.appears ? 'true' : undefined}
                  title={chapter.appears ? name : `${name} (não aparece)`}
                  aria-label={chapter.appears ? `Abrir o ${name}` : `Abrir o ${name}, onde não aparece`}
                  onClick={() => open(chapter)}
                />
              )
            })}
          </div>
          <span className={styles.appearMuted}>
            Aparece em {summary.count} de {total} {total === 1 ? 'capítulo' : 'capítulos'}
          </span>
        </div>
      )
    }
  }

  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>Aparições</h2>
        <span className={styles.sectionHeadEnd}>
          {language && <span className={styles.appearLanguage}>no texto em {LANGUAGE_NAMES[language]}</span>}
          {action}
        </span>
      </div>
      {content}
    </section>
  )
}
