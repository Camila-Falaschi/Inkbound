import { useCallback, useEffect, useState } from 'react'
import { placeName, type Place, type PlaceInput } from '../../../../shared/places'
import type { TimelineEvent } from '../../../../shared/timeline'
import { PlaceIcon, PlusIcon, SearchIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { useDraftSaver } from '../../lib/useDraftSaver'
import { useNavigation } from '../../navigation/NavigationProvider'
import type { BookRoute } from '../../navigation/routes'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { PlacePage } from './PlacePage'
import { eventsAt, filterPlaces } from './places'
import styles from '../characters/CharactersScreen.module.css'

// Tela "Lugares" do livro (L1a; o design não tem esta tela, então ela segue a de
// Personagens). À esquerda, a lista por nome com a busca; à direita, a ficha do lugar
// escolhido (sem escolha, o primeiro da lista). O escolhido fica na rota (com replace).
// A tela guarda os lugares; a ficha muda direto aqui, e o salvamento automático grava.
// Usa o mesmo CSS da tela de Personagens.

type PlacesRoute = Extract<BookRoute, { view: 'places' }>

type ListState = { status: 'loading' } | { status: 'ok'; places: Place[] } | { status: 'failed'; message: string }

export function PlacesScreen({ route }: { route: PlacesRoute }) {
  const { folderName, state: bookState } = useOpenBook()
  const { navigate, replace } = useNavigation()
  const showToast = useToast()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [search, setSearch] = useState('')
  const [created, setCreated] = useState<string | null>(null)
  const saver = useDraftSaver<Place>(
    (draft) => window.inkbound.savePlace(folderName, draft.id, toInput(draft)),
    'Não foi possível salvar o lugar.'
  )

  useEffect(() => {
    let current = true
    void window.inkbound
      .listPlaces(folderName)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (current) setList(result)
      })
    return () => {
      current = false
    }
  }, [folderName])

  // Os eventos da linha do tempo, para "Eventos aqui" na ficha. null = ainda lendo.
  const [events, setEvents] = useState<TimelineEvent[] | null>(null)
  const [yearWord, setYearWord] = useState('')
  useEffect(() => {
    let current = true
    void window.inkbound
      .listTimeline(folderName)
      .catch(() => null)
      .then((result) => {
        if (!current) return
        setEvents(result?.status === 'ok' ? result.events : [])
        if (result?.status === 'ok') setYearWord(result.yearWord)
      })
    return () => {
      current = false
    }
  }, [folderName])

  // Troca (ou acrescenta) um lugar na lista.
  const put = useCallback((place: Place) => {
    setList((previous) => {
      if (previous.status !== 'ok') return previous
      const exists = previous.places.some((item) => item.id === place.id)
      return {
        status: 'ok',
        places: exists ? previous.places.map((item) => (item.id === place.id ? place : item)) : [...previous.places, place]
      }
    })
  }, [])

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />

  const places = list.status === 'ok' ? list.places : []
  const shown = filterPlaces(places, search)
  const selected = places.find((place) => place.id === route.placeId) ?? filterPlaces(places, '')[0] ?? null

  function select(id: string | undefined) {
    void saver.flush()
    setCreated(null) // o cursor vai para o nome só na primeira vez que a ficha nova abre
    replace({ ...route, placeId: id })
  }

  function change(next: Place) {
    put(next)
    saver.change(next)
  }

  async function add() {
    await saver.flush()
    const result = await window.inkbound
      .addPlace(folderName)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível criar o lugar. ${result.message}`, { tone: 'error' })
      return
    }
    setSearch('')
    put(result.place)
    setCreated(result.place.id)
    replace({ ...route, placeId: result.place.id })
  }

  async function trash(place: Place) {
    await saver.flush()
    const result = await window.inkbound
      .trashPlace(folderName, place.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir o lugar. ${result.message}`, { tone: 'error' })
      return
    }
    setList((previous) =>
      previous.status === 'ok' ? { status: 'ok', places: previous.places.filter((item) => item.id !== place.id) } : previous
    )
    replace({ ...route, placeId: undefined })
    showToast(`“${placeName(place)}” foi para a lixeira.`, {
      action: {
        label: 'Desfazer',
        onClick: () =>
          void window.inkbound
            .restorePlace(folderName, place.id, result.deletedAt)
            .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
            .then((undone) => {
              if (undone.status !== 'restored') {
                showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
                return
              }
              put(place)
              replace({ ...route, placeId: place.id })
            })
      }
    })
  }

  return (
    <div className={styles.screen}>
      <section className={styles.list} aria-label="Lista de lugares">
        <div className={styles.listHead}>
          <h1 className={styles.title}>Lugares</h1>
          {places.length > 0 && <span className={styles.count}>{places.length}</span>}
        </div>
        <button type="button" className={styles.newButton} onClick={() => void add()}>
          <PlusIcon size={14} />
          Novo lugar
        </button>
        {places.length > 0 && (
          <label className={styles.search}>
            <SearchIcon size={14} />
            <input
              type="search"
              value={search}
              placeholder="Buscar lugar"
              aria-label="Buscar lugar"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        )}
        <div className={styles.groups}>
          {shown.map((place) => (
            <button
              key={place.id}
              type="button"
              className={styles.row}
              aria-current={place.id === selected?.id ? 'true' : undefined}
              onClick={() => select(place.id)}
            >
              <span className={styles.rowIcon} aria-hidden="true">
                <PlaceIcon size={15} />
              </span>
              <span className={styles.rowText}>
                <span className={styles.rowName}>{placeName(place)}</span>
                {place.kind.trim() && <span className={styles.rowRole}>{place.kind.trim()}</span>}
              </span>
            </button>
          ))}
          {search.trim() !== '' && shown.length === 0 && (
            <p className={styles.none}>Nenhum lugar com “{search.trim()}”.</p>
          )}
        </div>
      </section>

      <div className={styles.page}>
        {list.status === 'failed' && <p className={styles.error}>Não foi possível ler os lugares. {list.message}</p>}
        {list.status === 'ok' && !selected && (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>Nenhum lugar ainda.</p>
            <p>Crie o primeiro com “Novo lugar”, à esquerda.</p>
          </div>
        )}
        {selected && (
          <PlacePage
            key={selected.id}
            place={selected}
            status={saver.status}
            focusName={selected.id === created}
            events={events && eventsAt(events, selected.id)}
            yearWord={yearWord}
            onChange={change}
            onOpenEvent={(eventId) => navigate({ name: 'book', folderName, view: 'timeline', eventId })}
            onTrash={() => void trash(selected)}
          />
        )}
      </div>
    </div>
  )
}

function toInput(place: Place): PlaceInput {
  const { name, kind, fields, notes } = place
  return { name, kind, fields, notes }
}
