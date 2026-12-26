import { withoutSeparators } from '../../../../shared/separator-text'
import { useEffect, useState } from 'react'
import type { LibraryEntry } from '../../../../shared/book'
import type { HomeResult } from '../../../../shared/home'
import type { Fragment } from '../../../../shared/library-data'
import { questDateLabel, seedName } from '../../../../shared/labels'
import { coverPalette } from '../../components/BookCover'
import { useNavigation } from '../../navigation/NavigationProvider'
import { fragmentLine } from '../commonplace/fragmentLine'
import { useLibrary } from '../library/LibraryProvider'
import { ShelfRow } from '../library/Shelf'
import { useBooksPerRow } from '../library/useBooksPerRow'
import { SIZE_LABELS } from '../seeds/labels'
import { BackupReminderCard } from './BackupReminderCard'
import {
  BookWindow,
  CartoucheFrame,
  Flourish,
  QuestFrame,
  RedSeal,
  Sky,
  SmallFlourish
} from './HomeArt'
import { homeDate } from './home'
import { WeekConstellation } from './WeekConstellation'
import styles from './HomeScreen.module.css'

// O Início (V6, design: Home.dc.html), a tela que abre o app: o céu com a semana em
// estrelas, "Continuar escrevendo" (a cena salva por último, aberta com o cursor no
// fim), o lembrete de backup quando ele está velho (AJ13), a estante Em andamento numa
// fileira, a quest do dia (abre a tela da quest) e o fragmento do dia do
// Commonplace (o mesmo de Meus livros).

export function HomeScreen() {
  const { navigate } = useNavigation()
  const { state: library } = useLibrary()
  const [home, setHome] = useState<HomeResult | null>(null)
  const [fragment, setFragment] = useState<Fragment | null>(null)
  // O lembrete de backup some na hora depois do backup ou do "Agora não".
  const [reminderClosed, setReminderClosed] = useState(false)
  const [shelfElement, setShelfElement] = useState<HTMLDivElement | null>(null)
  const perRow = useBooksPerRow(shelfElement)

  useEffect(() => {
    let current = true
    void window.inkbound
      .getHome()
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (current) setHome(result)
      })
    // O fragmento do dia tem o próprio pedido (o mesmo da estante); sem ele, o cartão some.
    void window.inkbound
      .getFragmentOfTheDay()
      .catch(() => null)
      .then((result) => {
        if (current && result?.status === 'ok') setFragment(result.fragment)
      })
    return () => {
      current = false
    }
  }, [])

  // Primeiro os livros em destaque, depois os em andamento (em cada grupo, os editados por
  // último primeiro); o cartão de novo livro ocupa um lugar.
  const writing = (library.status === 'ok' ? library.entries : [])
    .filter((entry): entry is Extract<LibraryEntry, { status: 'ok' }> => entry.status === 'ok')
    .filter((entry) => entry.book.shelf === 'featured' || entry.book.shelf === 'writing')
    .sort(
      (a, b) =>
        Number(b.book.shelf === 'featured') - Number(a.book.shelf === 'featured') ||
        b.book.updatedAt.localeCompare(a.book.updatedAt)
    )
  const shelfItems: (LibraryEntry | 'new-book')[] = [...writing.slice(0, Math.max(0, perRow - 1)), 'new-book']
  const data = home?.status === 'ok' ? home : null

  return (
    <div className={styles.home}>
      <Sky />
      <div className={styles.content}>
        <div className={styles.main}>
          <span className={styles.date}>{homeDate(new Date())}</span>
          <h1 className={styles.heading}>
            De volta
            <br />
            às suas histórias
          </h1>
          <Flourish />
          {data && <WeekConstellation week={data.week} />}
          {home?.status === 'failed' && (
            <p className={styles.failure} role="alert">
              Não foi possível montar o Início. {home.message}
            </p>
          )}

          {data && <ContinueWriting data={data} />}
          {data?.backupReminder && !reminderClosed && (
            <BackupReminderCard reminder={data.backupReminder} onClose={() => setReminderClosed(true)} />
          )}

          <section className={styles.shelf} aria-labelledby="home-shelf">
            <div className={styles.shelfHeader}>
              <h2 id="home-shelf" className={styles.shelfHeading}>
                Suas estantes
              </h2>
              <svg className={styles.shelfOrnament} viewBox="0 0 200 20" aria-hidden="true">
                <path d="M2 10 L150 9.4 L150 10.6 Z" className={styles.flourishFill} />
                <path d="M160 10 l6 -6 6 6 -6 6z" className={styles.flourishFill} />
                <circle cx="184" cy="10" r="2" className={styles.flourishFill} />
                <circle cx="194" cy="10" r="1.3" className={styles.flourishFill} />
              </svg>
              <button type="button" className={styles.allShelves} onClick={() => navigate({ name: 'library' })}>
                Todas as estantes →
              </button>
            </div>
            <div ref={setShelfElement} className={styles.shelfRow}>
              <ShelfRow
                items={shelfItems}
                onOpen={(entry) => navigate({ name: 'book', folderName: entry.folderName, view: 'overview' })}
                onNewBook={() => navigate({ name: 'new-book' })}
              />
            </div>
          </section>
        </div>

        {(data?.quest || fragment) && (
          <aside className={styles.side} aria-label="Para hoje">
            {data?.quest && (
              <button
                type="button"
                className={styles.quest}
                onClick={() => navigate({ name: 'seed-reading', seedId: data.quest!.id })}
              >
                <QuestFrame />
                <span className={styles.questBody}>
                  <span className={styles.questTop}>
                    <span className={styles.questLabel}>Quest do dia</span>
                    <span className={styles.questNumber}>{questDateLabel(data.quest.createdAt)}</span>
                  </span>
                  <span className={styles.questText}>{data.quest.title || seedName(data.quest)}</span>
                  {data.quest.title && <span className={styles.questPremise}>{withoutSeparators(data.quest.premise)}</span>}
                  <span className={styles.questBottom}>
                    {data.quest.size ? (
                      <span className={styles.questSize}>{SIZE_LABELS[data.quest.size]}</span>
                    ) : (
                      <span />
                    )}
                    <span className={styles.questGo}>Ler a quest →</span>
                  </span>
                </span>
              </button>
            )}

            {fragment && (
              <button
                type="button"
                className={styles.fragment}
                onClick={() => navigate({ name: 'commonplace-reading', fragmentId: fragment.id })}
              >
                <RedSeal />
                <span className={styles.fragmentLabel}>Do seu Commonplace</span>
                <span className={styles.fragmentText}>{withoutSeparators(fragmentLine(fragment))}</span>
                <SmallFlourish />
              </button>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}

/** "Continuar escrevendo": o livro, onde fica a cena e a frase em que ela parou. */
function ContinueWriting({ data }: { data: Extract<HomeResult, { status: 'ok' }> }) {
  const { navigate } = useNavigation()
  const place = data.continueWriting

  return (
    <section className={styles.cartouche} aria-labelledby="home-continue">
      <CartoucheFrame />
      <div className={styles.cartoucheContent}>
        <BookWindow palette={coverPalette(place?.book.coverColor ?? 'green', place?.book.shelf)} />
        <div className={styles.cartoucheText}>
          <span id="home-continue" className={styles.cartoucheLabel}>
            {place ? 'Continuar escrevendo' : 'Para começar'}
          </span>
          <span className={styles.cartoucheTitle}>{place ? place.book.title : 'Uma história nova'}</span>
          <span className={styles.cartoucheWhere}>
            {place
              ? `${place.where} — “${place.lastSentence}${place.midSentence ? '…”' : '”'}${
                  place.midSentence ? ' você parou no meio da frase.' : ''
                }`
              : 'Quando você escrever, o Início guarda onde parou.'}
          </span>
        </div>
        <button
          type="button"
          className={styles.continue}
          onClick={() =>
            place
              ? navigate({
                  name: 'book',
                  folderName: place.folderName,
                  view: 'manuscript',
                  sceneId: place.sceneId,
                  language: place.language,
                  writeAtEnd: true
                })
              : navigate({ name: 'new-book' })
          }
        >
          {place ? 'Continuar' : 'Novo livro'}
          <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.continueArrow}>
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </section>
  )
}
