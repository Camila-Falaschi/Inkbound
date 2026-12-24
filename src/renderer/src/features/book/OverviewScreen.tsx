import { useEffect, useState } from 'react'
import type { Book, BookOverview, Language, SafetyCopyInfo } from '../../../../shared/book'
import { BookCover } from '../../components/BookCover'
import { Button } from '../../components/Button'
import { useToast } from '../../components/Toast'
import {
  formatDate,
  formatDateTime,
  formatLanguageNames,
  formatNumber,
  LANGUAGE_NAMES,
  plural
} from '../../lib/format'
import { useReadableCopy } from '../../lib/useReadableCopy'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useLibrary } from '../library/LibraryProvider'
import { BookProgress } from './BookProgress'
import { useOpenBook } from './OpenBookProvider'
import styles from './OverviewScreen.module.css'

// Visão geral do livro (design: Overview.dc.html).
// Mostra só o que existe de verdade. Ficam de fora até existirem:
// "Continuar escrevendo", personagens, eventos, notas, comentários e atividade recente.
export function OverviewScreen() {
  const { state } = useOpenBook()

  if (state.status === 'loading') return null // é rápido; evita piscar uma tela vazia
  if (state.status === 'failed') return <BookUnavailable message={state.message} />
  return <Overview overview={state.overview} />
}

/**
 * Quando o livro não abre (danificado, apagado por fora...): mostra o motivo e,
 * se houver cópia de segurança automática, oferece restaurar a mais recente.
 */
/** O título do quadro dos idiomas: "IDIOMA", "DUAS VERSÕES", "TRÊS VERSÕES"... */
function versionsHeading(count: number): string {
  if (count < 2) return 'IDIOMA'
  const words = ['DUAS', 'TRÊS', 'QUATRO', 'CINCO', 'SEIS']
  return `${words[count - 2] ?? count} VERSÕES`
}

export function BookUnavailable({ message }: { message: string }) {
  const { folderName, reload } = useOpenBook()
  const library = useLibrary()
  const { reset } = useNavigation()
  const showToast = useToast()

  const [safety, setSafety] = useState<SafetyCopyInfo | null>(null)
  const [restoring, setRestoring] = useState(false)
  const [restoreError, setRestoreError] = useState<string | null>(null)

  useEffect(() => {
    void window.inkbound.getSafetyCopyInfo(folderName).then((result) => {
      if (result.status === 'ok') setSafety(result.info)
    })
  }, [folderName])

  async function restore() {
    setRestoring(true)
    setRestoreError(null)
    const result = await window.inkbound.restoreSafetyCopy(folderName)
    setRestoring(false)
    if (result.status === 'failed') {
      setRestoreError(result.message)
      return
    }
    // O livro volta a abrir: a Visão geral aparece no lugar desta mensagem.
    await Promise.all([reload(), library.reload()])
    showToast(`Livro restaurado a partir da cópia de ${formatDateTime(result.copyCreatedAt)}.`)
  }

  return (
    <div className={styles.screen}>
      <section role="alert" className={styles.failure}>
        <h1 className={styles.failureTitle}>Não foi possível abrir este livro</h1>
        <p>{message}</p>

        {safety && safety.latestAt && (
          <div className={styles.recovery}>
            <p>
              Existe uma cópia de segurança automática deste livro, de{' '}
              <strong>{formatDateTime(safety.latestAt)}</strong>. Restaurar troca o arquivo atual por
              ela; o arquivo danificado fica guardado na pasta <code>.seguranca</code> do livro.
            </p>
            <Button onClick={() => void restore()} disabled={restoring}>
              {restoring ? 'Restaurando…' : 'Restaurar a cópia de segurança'}
            </Button>
            {restoreError && <p className={styles.recoveryError}>{restoreError}</p>}
          </div>
        )}

        {safety && !safety.latestAt && (
          <p>
            Este livro não tem cópias de segurança automáticas. Se você tiver um backup no HD externo,
            copie a pasta do livro de lá para a biblioteca.
          </p>
        )}

        <Button variant="secondary" onClick={() => reset({ name: 'library' })}>
          Voltar para Meus livros
        </Button>
      </section>
    </div>
  )
}

function Overview({ overview }: { overview: BookOverview }) {
  const { navigate } = useNavigation()
  const readableCopy = useReadableCopy()
  const { folderName, book, stats, coverImages } = overview
  const label = [book.genre, formatLanguageNames(book.languages)].filter(Boolean).join(' · ')
  // A contracapa só existe quando ela sobe a imagem dela (ajuste 24): sem ela, nada de virar.
  const [turned, setTurned] = useState(false)
  const hasBack = Boolean(coverImages.back)
  const showingBack = turned && hasBack

  return (
    <div className={styles.screen}>
      <section className={styles.hero}>
        <div className={styles.cover}>
          <div className={`${styles.flipper} ${showingBack ? styles.flipped : ''}`}>
            <div className={styles.face}>
              <BookCover
                title={book.title}
                color={book.coverColor}
                shelf={book.shelf}
                cover={book.cover}
                image={coverImages.front}
              />
            </div>
            {hasBack && (
              <div className={`${styles.face} ${styles.backFace}`}>
                <BookCover
                  title={book.title}
                  color={book.coverColor}
                  shelf={book.shelf}
                  image={coverImages.back}
                  side="back"
                />
              </div>
            )}
          </div>
          {hasBack && (
            <button
              type="button"
              className={styles.turnButton}
              aria-pressed={showingBack}
              onClick={() => setTurned((current) => !current)}
            >
              {showingBack ? 'Ver a capa' : 'Ver a contracapa'}
            </button>
          )}
        </div>
        <div className={styles.heroText}>
          <span className={styles.label}>{label.toUpperCase()}</span>
          <h1 className={styles.title}>{book.title}</h1>
          {/* O nome vem das Configurações: um só para todos os livros (ajuste 5). */}
          {overview.author && <p className={styles.author}>de {overview.author}</p>}
          <p className={styles.created}>Criado em {formatDate(book.createdAt)}</p>
          <div className={styles.heroActions}>
            <Button variant="secondary" onClick={() => navigate({ name: 'book', folderName, view: 'edit' })}>
              Editar informações
            </Button>
            <Button variant="secondary" onClick={() => void readableCopy.save(folderName)} disabled={readableCopy.saving}>
              {readableCopy.saving ? 'Salvando a cópia…' : 'Salvar uma cópia para ler…'}
            </Button>
          </div>
        </div>
      </section>

      <SynopsisSection book={book} />

      <section aria-label="O livro em números" className={styles.stats}>
        <Stat value={stats.words} label={plural(stats.words, 'palavra', 'palavras')} />
        <Stat value={stats.chapters} label={plural(stats.chapters, 'capítulo', 'capítulos')} />
      </section>

      <div className={styles.columns}>
        <BookProgress />

        <section aria-label="Idiomas" className={styles.languages}>
          <span className={styles.cardLabel}>
            {versionsHeading(stats.wordsByLanguage.length)}
          </span>
          {stats.wordsByLanguage.map(({ language, words }) => (
            <div key={language} className={styles.languageRow}>
              <span>{LANGUAGE_NAMES[language]}</span>
              <span>
                {formatNumber(words)} {plural(words, 'palavra', 'palavras')}
              </span>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}

/**
 * A sinopse (ajuste 26), escrita em Editar informações. Só aparece quando há uma; com mais
 * de uma, os botões dos idiomas trocam o texto.
 */
function SynopsisSection({ book }: { book: Book }) {
  const written = book.languages.filter((language) => book.synopsis[language])
  const [chosen, setChosen] = useState<Language | null>(null)
  const language = written.find((item) => item === chosen) ?? written[0]
  if (!language) return null
  return (
    <section aria-label="Sinopse" className={styles.synopsis}>
      <div className={styles.synopsisHead}>
        <h2 className={styles.sectionTitle}>Sinopse</h2>
        {written.length > 1 && (
          <div role="group" aria-label="Idioma da sinopse" className={styles.synopsisLanguages}>
            {written.map((item) => (
              <button
                key={item}
                type="button"
                className={styles.synopsisLanguage}
                aria-pressed={item === language}
                onClick={() => setChosen(item)}
              >
                {LANGUAGE_NAMES[item]}
              </button>
            ))}
          </div>
        )}
      </div>
      <p lang={language} className={styles.synopsisText}>
        {book.synopsis[language]}
      </p>
    </section>
  )
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statValue}>{formatNumber(value)}</span>
      <span className={styles.statLabel}>{label}</span>
    </div>
  )
}
