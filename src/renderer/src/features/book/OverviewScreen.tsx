import type { BookOverview } from '../../../../shared/book'
import { BookCover } from '../../components/BookCover'
import { Button } from '../../components/Button'
import { formatDate, formatLanguageNames, formatNumber, LANGUAGE_NAMES, plural } from '../../lib/format'
import { useNavigation } from '../../navigation/NavigationProvider'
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

/** Mensagem para quando o livro não pode ser aberto (apagado por fora, danificado...). */
export function BookUnavailable({ message }: { message: string }) {
  const { reset } = useNavigation()
  return (
    <div className={styles.screen}>
      <section role="alert" className={styles.failure}>
        <h1 className={styles.failureTitle}>Não foi possível abrir este livro</h1>
        <p>{message}</p>
        <Button variant="secondary" onClick={() => reset({ name: 'library' })}>
          Voltar para Meus livros
        </Button>
      </section>
    </div>
  )
}

function Overview({ overview }: { overview: BookOverview }) {
  const { navigate } = useNavigation()
  const { folderName, book, stats } = overview
  const label = [book.genre, formatLanguageNames(book.languages)].filter(Boolean).join(' · ')

  return (
    <div className={styles.screen}>
      <section className={styles.hero}>
        <div className={styles.cover}>
          <BookCover title={book.title} color={book.coverColor} />
        </div>
        <div className={styles.heroText}>
          <span className={styles.label}>{label.toUpperCase()}</span>
          <h1 className={styles.title}>{book.title}</h1>
          {book.author && <p className={styles.author}>de {book.author}</p>}
          <p className={styles.created}>Criado em {formatDate(book.createdAt)}</p>
          <div className={styles.heroActions}>
            <Button variant="secondary" onClick={() => navigate({ name: 'book', folderName, view: 'edit' })}>
              Editar informações
            </Button>
          </div>
        </div>
      </section>

      <section aria-label="O livro em números" className={styles.stats}>
        <Stat value={stats.words} label={plural(stats.words, 'palavra', 'palavras')} />
        <Stat value={stats.chapters} label={plural(stats.chapters, 'capítulo', 'capítulos')} />
      </section>

      <div className={styles.columns}>
        <section aria-label="Progresso" className={styles.progress}>
          <h2 className={styles.sectionTitle}>Progresso</h2>
          <p className={styles.emptyText}>Ainda não há capítulos.</p>
        </section>

        <section aria-label="Idiomas" className={styles.languages}>
          <span className={styles.cardLabel}>
            {stats.wordsByLanguage.length > 1 ? 'DUAS VERSÕES' : 'IDIOMA'}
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

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statValue}>{formatNumber(value)}</span>
      <span className={styles.statLabel}>{label}</span>
    </div>
  )
}
