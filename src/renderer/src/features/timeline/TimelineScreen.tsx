import { useCallback, useEffect, useState } from 'react'
import { eventTitle, type TimelineEvent, type TimelineEventInput } from '../../../../shared/timeline'
import { PlusIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { useDraftSaver } from '../../lib/useDraftSaver'
import { useNavigation } from '../../navigation/NavigationProvider'
import type { BookRoute } from '../../navigation/routes'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { EventPanel } from './EventPanel'
import { placeAfterChange, timelineRows, yearLabel } from './timeline'
import styles from './TimelineScreen.module.css'

// Tela "Linha do tempo" do livro (design: Timeline.dc.html). Os eventos numa linha
// vertical, em ordem de ano; clicar num abre o painel à direita, onde ele é editado e
// salvo sozinho. O evento aberto fica na rota (com replace).
// Ficam para o T1b: arrastar e o marco "A história começa"; para o T2: as ligações
// com personagens, capítulos e lugares e a aba "Por personagem".

type TimelineRoute = Extract<BookRoute, { view: 'timeline' }>

type ListState =
  | { status: 'loading' }
  | { status: 'ok'; events: TimelineEvent[] }
  | { status: 'failed'; message: string }

export function TimelineScreen({ route }: { route: TimelineRoute }) {
  const { folderName, state: bookState } = useOpenBook()
  const { replace } = useNavigation()
  const showToast = useToast()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [created, setCreated] = useState<string | null>(null)
  const saver = useDraftSaver<TimelineEvent>(
    (draft) => window.inkbound.saveTimelineEvent(folderName, draft.id, toInput(draft)),
    'Não foi possível salvar o evento.'
  )

  useEffect(() => {
    let current = true
    void window.inkbound
      .listTimeline(folderName)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (!current) return
        setList(result.status === 'ok' ? { status: 'ok', events: result.events } : result)
      })
    return () => {
      current = false
    }
  }, [folderName])

  const put = useCallback((event: TimelineEvent) => {
    setList((previous) => {
      if (previous.status !== 'ok') return previous
      const exists = previous.events.some((item) => item.id === event.id)
      return {
        status: 'ok',
        events: exists ? previous.events.map((item) => (item.id === event.id ? event : item)) : [...previous.events, event]
      }
    })
  }, [])

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />

  const events = list.status === 'ok' ? list.events : []
  const rows = timelineRows(events)
  const selected = events.find((event) => event.id === route.eventId) ?? null
  const lastYear = rows.at(-1)?.event.year

  function select(id: string | undefined) {
    void saver.flush()
    setCreated(null) // o cursor vai para o título só na primeira vez que o evento novo abre
    replace({ ...route, eventId: id })
  }

  function change(previous: TimelineEvent, next: TimelineEvent) {
    const placed = placeAfterChange(events, previous, next)
    put(placed)
    saver.change(placed)
  }

  async function add(year?: number) {
    await saver.flush()
    const result = await window.inkbound
      .addTimelineEvent(folderName, year)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível criar o evento. ${result.message}`, { tone: 'error' })
      return
    }
    put(result.event)
    setCreated(result.event.id)
    replace({ ...route, eventId: result.event.id })
  }

  async function trash(event: TimelineEvent) {
    await saver.flush()
    const result = await window.inkbound
      .trashTimelineEvent(folderName, event.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir o evento. ${result.message}`, { tone: 'error' })
      return
    }
    setList((previous) =>
      previous.status === 'ok' ? { status: 'ok', events: previous.events.filter((item) => item.id !== event.id) } : previous
    )
    replace({ ...route, eventId: undefined })
    showToast(`“${eventTitle(event)}” foi para a lixeira.`, {
      action: {
        label: 'Desfazer',
        onClick: () =>
          void window.inkbound
            .restoreTimelineEvent(folderName, event.id, result.deletedAt)
            .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
            .then((undone) => {
              if (undone.status !== 'restored') {
                showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
                return
              }
              put(event)
              replace({ ...route, eventId: event.id })
            })
      }
    })
  }

  return (
    <div className={styles.screen} data-panel={selected ? 'open' : undefined}>
      <div className={styles.main}>
        <header className={styles.header}>
          <h1 className={styles.title}>Linha do tempo</h1>
          <button type="button" className={styles.newButton} onClick={() => void add()}>
            <PlusIcon size={14} />
            Novo evento
          </button>
        </header>

        {list.status === 'failed' && <p className={styles.error}>Não foi possível ler a linha do tempo. {list.message}</p>}
        {list.status === 'ok' && events.length === 0 && (
          <p className={styles.empty}>Nenhum evento ainda. Crie o primeiro com “Novo evento”.</p>
        )}

        {rows.length > 0 && (
          <ol className={styles.line}>
            {rows.map(({ event, showYear }) => {
              const isSelected = event.id === selected?.id
              return (
                <li key={event.id} className={styles.item}>
                  <span className={styles.year}>{showYear ? yearLabel(event.year) : ''}</span>
                  <span className={styles.dot} data-selected={isSelected || undefined} aria-hidden="true" />
                  <button
                    type="button"
                    className={styles.card}
                    aria-pressed={isSelected}
                    aria-label={`${eventTitle(event)}, ${yearLabel(event.year)}`}
                    onClick={() => select(event.id)}
                  >
                    <span className={styles.cardTitle}>{eventTitle(event)}</span>
                    {event.when.trim() && <span className={styles.cardWhen}>{event.when.trim()}</span>}
                    {event.notes.trim() && <span className={styles.cardNotes}>{event.notes.trim()}</span>}
                  </button>
                </li>
              )
            })}
            {lastYear !== undefined && (
              <li className={styles.item}>
                <span className={styles.year} />
                <button type="button" className={styles.addAfter} onClick={() => void add(lastYear)}>
                  <PlusIcon size={14} />
                  Adicionar evento no ano {lastYear}
                </button>
              </li>
            )}
          </ol>
        )}
      </div>

      {selected && (
        <EventPanel
          key={selected.id}
          event={selected}
          status={saver.status}
          focusTitle={selected.id === created}
          onChange={(next) => change(selected, next)}
          onClose={() => select(undefined)}
          onTrash={() => void trash(selected)}
        />
      )}
    </div>
  )
}

function toInput(event: TimelineEvent): TimelineEventInput {
  const { title, year, when, notes } = event
  return { title, year, when, notes }
}
