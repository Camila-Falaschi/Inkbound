import { useCallback, useEffect, useRef, useState } from 'react'
import { characterName, compareCharacters, type BookCharacter } from '../../../../shared/characters'
import { comparePlaces, placeName, type Place } from '../../../../shared/places'
import { eventTitle, type TimelineEvent, type TimelineEventInput } from '../../../../shared/timeline'
import { GripIcon, PlusIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { firstSceneId } from '../../lib/structure'
import { useDraftSaver } from '../../lib/useDraftSaver'
import { useNavigation } from '../../navigation/NavigationProvider'
import type { BookRoute } from '../../navigation/routes'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { Avatar } from '../characters/Avatar'
import { useStructure } from '../manuscript/StructureProvider'
import { EventPanel } from './EventPanel'
import { StartPanel } from './StartPanel'
import {
  applyOrder,
  chapterLabel,
  chaptersOf,
  eventsOf,
  moveByStep,
  moveWithinYear,
  placeAfterChange,
  timelineRows,
  yearLabel,
  type ChapterOption,
  type YearOrder
} from './timeline'
import styles from './TimelineScreen.module.css'

// Tela "Linha do tempo" do livro (design: Timeline.dc.html). Os eventos numa linha
// vertical, em ordem de ano, com o marco "A história começa" no ano dele. Clicar num
// evento (ou no marco) abre o painel à direita, onde ele é editado e salvo sozinho.
// Arrastar um cartão (ou Alt+↑ / Alt+↓) muda a ordem dentro do mesmo ano.
// O que está aberto fica na rota (com replace). Os cartões mostram os personagens e
// capítulos ligados (T2a). A aba "Por personagem" (T2b) mostra só os eventos de quem for
// escolhido na fileira de nomes, com o marco no lugar de sempre. Os lugares ficam para o L1.

type TimelineRoute = Extract<BookRoute, { view: 'timeline' }>

type ListState =
  | { status: 'loading' }
  | { status: 'ok'; events: TimelineEvent[]; storyStart: number | null; yearWord: string }
  | { status: 'failed'; message: string }

export function TimelineScreen({ route }: { route: TimelineRoute }) {
  const { folderName, state: bookState } = useOpenBook()
  const structure = useStructure()
  const { navigate, replace } = useNavigation()
  const showToast = useToast()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [created, setCreated] = useState<string | null>(null)
  // Arrastando: qual evento e onde ele cairia (antes ou depois de qual).
  const [dragging, setDragging] = useState<string | null>(null)
  const [drop, setDrop] = useState<{ id: string; place: 'before' | 'after' } | null>(null)
  const saver = useDraftSaver<TimelineEvent>(
    (draft) => window.inkbound.saveTimelineEvent(folderName, draft.id, toInput(draft)),
    'Não foi possível salvar o evento.'
  )
  const startSaver = useDraftSaver<number>(
    (year) => window.inkbound.setStoryStart(folderName, year),
    'Não foi possível salvar o ano em que a história começa.'
  )
  // A palavra do ano (D5): "Ano", "Era"... salva sozinha, como o resto.
  const wordSaver = useDraftSaver<string>(
    (word) => window.inkbound.setYearWord(folderName, word),
    'Não foi possível salvar a palavra do ano.'
  )

  useEffect(() => {
    let current = true
    void window.inkbound
      .listTimeline(folderName)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (current) setList(result)
      })
    return () => {
      current = false
    }
  }, [folderName])

  // Os personagens do livro, para os nomes nos cartões, a aba "Por personagem" e o
  // "+ Adicionar" do painel. null = ainda lendo.
  const [loadedCharacters, setCharacters] = useState<BookCharacter[] | null>(null)
  const characters = loadedCharacters ?? []
  // O último escolhido na aba "Por personagem" (voltar à aba volta a ele).
  const lastPerson = useRef<string | null>(null)
  useEffect(() => {
    let current = true
    void window.inkbound
      .listCharacters(folderName)
      .catch(() => null)
      .then((result) => {
        if (current) setCharacters(result?.status === 'ok' ? [...result.characters].sort(compareCharacters) : [])
      })
    return () => {
      current = false
    }
  }, [folderName])

  // Os lugares do livro, por nome: para "Lugar · Arken" nos cartões e o painel.
  const [places, setPlaces] = useState<Place[]>([])
  useEffect(() => {
    let current = true
    void window.inkbound
      .listPlaces(folderName)
      .catch(() => null)
      .then((result) => {
        if (current && result?.status === 'ok') setPlaces([...result.places].sort(comparePlaces))
      })
    return () => {
      current = false
    }
  }, [folderName])

  // Mudanças na lista, guardando o resto (o marco, os outros eventos).
  const update = useCallback((change: (events: TimelineEvent[]) => TimelineEvent[]) => {
    setList((previous) => (previous.status === 'ok' ? { ...previous, events: change(previous.events) } : previous))
  }, [])
  const put = useCallback(
    (event: TimelineEvent) =>
      update((events) =>
        events.some((item) => item.id === event.id)
          ? events.map((item) => (item.id === event.id ? event : item))
          : [...events, event]
      ),
    [update]
  )
  const setStart = useCallback((storyStart: number | null) => {
    setList((previous) => (previous.status === 'ok' ? { ...previous, storyStart } : previous))
  }, [])

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />

  const events = list.status === 'ok' ? list.events : []
  const storyStart = list.status === 'ok' ? list.storyStart : null
  const yearWord = list.status === 'ok' ? list.yearWord : ''
  const label = (year: number) => yearLabel(year, yearWord)
  // Na aba "Por personagem", só os eventos dele (sem ninguém escolhido, nenhum).
  const byCharacter = route.characterId !== undefined
  const person = characters.find((character) => character.id === route.characterId) ?? null
  if (person) lastPerson.current = person.id
  const shown = byCharacter ? (person ? eventsOf(events, person.id) : []) : events
  const rows = shown.length > 0 ? timelineRows(shown, storyStart) : []
  const selected = events.find((event) => event.id === route.eventId) ?? null
  const startOpen = Boolean(route.start) && storyStart !== null
  const lastYear = shown.length > 0 ? Math.max(...shown.map((event) => event.year)) : undefined
  const nodes = structure.state.status === 'ok' ? structure.state.nodes : []
  const firstScene = firstSceneId(nodes)
  const openFirstChapter = firstScene
    ? () => navigate({ name: 'book', folderName, view: 'manuscript', sceneId: firstScene })
    : null
  const chapters = chaptersOf(nodes)
  const openChapter = (chapter: ChapterOption) => {
    if (chapter.sceneId) navigate({ name: 'book', folderName, view: 'manuscript', sceneId: chapter.sceneId })
  }

  function open(changes: { eventId?: string; start?: boolean }) {
    void saver.flush()
    void startSaver.flush()
    setCreated(null) // o cursor vai para o título só na primeira vez que o evento novo abre
    replace({ ...route, eventId: changes.eventId, start: changes.start || undefined })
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
    // Na aba "Por personagem", o evento novo já nasce ligado a quem está escolhido
    // (senão ele sumiria da tela na hora).
    if (person) {
      const linked = { ...result.event, characterIds: [person.id] }
      put(linked)
      saver.change(linked)
    } else {
      put(result.event)
    }
    setCreated(result.event.id)
    replace({ ...route, eventId: result.event.id, start: undefined })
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
    update((current) => current.filter((item) => item.id !== event.id))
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
              replace({ ...route, eventId: event.id, start: undefined })
            })
      }
    })
  }

  // A ordem nova de um ano: a tela muda na hora; o main grava. Se falhar, a lista é
  // lida de novo (para não ficar mostrando uma ordem que não foi guardada).
  async function reorder(order: YearOrder | null) {
    if (!order) return
    await saver.flush()
    update((current) => applyOrder(current, order))
    const result = await window.inkbound
      .reorderTimeline(folderName, order.year, order.ids)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível mudar a ordem. ${result.message}`, { tone: 'error' })
      const fresh = await window.inkbound.listTimeline(folderName).catch(() => null)
      if (fresh?.status === 'ok') setList(fresh)
    }
  }

  // Marcar onde a história começa: no ano do último evento (ela ajusta no painel).
  async function addStart() {
    const year = lastYear ?? 0
    const result = await window.inkbound
      .setStoryStart(folderName, year)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível pôr o marco. ${result.message}`, { tone: 'error' })
      return
    }
    setStart(result.storyStart)
    open({ start: true })
  }

  async function removeStart(year: number) {
    await startSaver.flush()
    const result = await window.inkbound
      .setStoryStart(folderName, null)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível tirar o marco. ${result.message}`, { tone: 'error' })
      return
    }
    setStart(null)
    replace({ ...route, start: undefined })
    showToast('O marco “A história começa” saiu.', {
      action: {
        label: 'Desfazer',
        onClick: () =>
          void window.inkbound
            .setStoryStart(folderName, year)
            .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
            .then((undone) => {
              if (undone.status === 'saved') setStart(undone.storyStart)
              else showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
            })
      }
    })
  }

  // Trocar de aba ou de personagem. O painel aberto continua aberto.
  function showCharacter(characterId: string | undefined) {
    replace({ ...route, characterId })
  }
  // Quem a aba "Por personagem" mostra ao ser escolhida: o último visto, senão o primeiro.
  const firstPerson =
    characters.find((character) => character.id === lastPerson.current)?.id ?? characters[0]?.id

  function endDrag() {
    setDragging(null)
    setDrop(null)
  }

  const draggedYear = events.find((event) => event.id === dragging)?.year

  return (
    <div className={styles.screen} data-panel={selected || startOpen ? 'open' : undefined}>
      <div className={styles.main}>
        <header className={styles.header}>
          <h1 className={styles.title}>Linha do tempo</h1>
          <div className={styles.headerTools}>
            <div role="tablist" aria-label="O que mostrar" className={styles.tabs}>
              <button
                type="button"
                role="tab"
                aria-selected={!byCharacter}
                className={styles.tab}
                onClick={() => showCharacter(undefined)}
              >
                A história toda
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={byCharacter}
                className={styles.tab}
                disabled={!byCharacter && !firstPerson}
                title={!firstPerson ? 'O livro ainda não tem personagens' : undefined}
                onClick={() => firstPerson && showCharacter(firstPerson)}
              >
                Por personagem
              </button>
            </div>
            <button type="button" className={styles.newButton} onClick={() => void add()}>
              <PlusIcon size={14} />
              Novo evento
            </button>
          </div>
        </header>
        <label className={styles.yearWord}>
          Contar o tempo em
          <input
            value={yearWord}
            maxLength={30}
            placeholder="Ano"
            aria-label="A palavra do ano (Ano, Era, Ciclo…)"
            title="A palavra que aparece antes do número: Ano 21, Era 21, Ciclo 21…"
            onChange={(event) => {
              const word = event.target.value
              setList((previous) => (previous.status === 'ok' ? { ...previous, yearWord: word } : previous))
              wordSaver.change(word)
            }}
          />
        </label>

        {byCharacter && characters.length > 0 && (
          <div role="group" aria-label="Personagem" className={styles.people}>
            {characters.map((character) => (
              <button
                key={character.id}
                type="button"
                className={styles.person}
                aria-pressed={character.id === person?.id}
                onClick={() => showCharacter(character.id)}
              >
                <Avatar id={character.id} name={character.name} portrait={character.portrait} size="tiny" />
                {characterName(character)}
              </button>
            ))}
          </div>
        )}

        {list.status === 'failed' && <p className={styles.error}>Não foi possível ler a linha do tempo. {list.message}</p>}
        {list.status === 'ok' && events.length === 0 && (
          <p className={styles.empty}>Nenhum evento ainda. Crie o primeiro com “Novo evento”.</p>
        )}
        {list.status === 'ok' && events.length > 0 && byCharacter && loadedCharacters && !person && (
          <p className={styles.empty}>Escolha um personagem para ver os eventos dele.</p>
        )}
        {list.status === 'ok' && events.length > 0 && person && shown.length === 0 && (
          <p className={styles.empty}>
            {characterName(person)} ainda não está em nenhum evento. Ligue pelo painel do evento, em “Personagens”.
          </p>
        )}

        {rows.length > 0 && (
          <ol className={styles.line}>
            {rows.map((row) => {
              if (row.kind === 'start') {
                return (
                  <li key="start" className={styles.item}>
                    <span className={styles.year}>{label(row.year)}</span>
                    <span className={styles.diamond} aria-hidden="true" />
                    <div className={styles.startCard} data-selected={startOpen || undefined}>
                      <button
                        type="button"
                        className={styles.startMain}
                        aria-pressed={startOpen}
                        onClick={() => open({ start: true })}
                      >
                        <span className={styles.startLabel}>A história começa</span>
                        <span className={styles.startTitle}>Capítulo 1 começa</span>
                      </button>
                      {openFirstChapter && (
                        <button type="button" className={styles.startOpen} onClick={openFirstChapter}>
                          Abrir capítulo
                        </button>
                      )}
                    </div>
                  </li>
                )
              }
              const { event, showYear } = row
              const isSelected = event.id === selected?.id
              // Só dá para soltar num evento do mesmo ano do que está sendo arrastado.
              const canDrop = dragging !== null && dragging !== event.id && draggedYear === event.year
              return (
                <li
                  key={event.id}
                  className={styles.item}
                  data-dragging={dragging === event.id || undefined}
                  draggable
                  onDragStart={(dragEvent) => {
                    setDragging(event.id)
                    dragEvent.dataTransfer.effectAllowed = 'move'
                    dragEvent.dataTransfer.setData('text/plain', eventTitle(event))
                  }}
                  onDragOver={(dragEvent) => {
                    if (!canDrop) return
                    dragEvent.preventDefault()
                    const box = dragEvent.currentTarget.getBoundingClientRect()
                    const place = dragEvent.clientY > box.top + box.height / 2 ? 'after' : 'before'
                    if (drop?.id !== event.id || drop.place !== place) setDrop({ id: event.id, place })
                  }}
                  onDrop={(dragEvent) => {
                    dragEvent.preventDefault()
                    if (dragging && drop) void reorder(moveWithinYear(events, dragging, drop.id, drop.place))
                    endDrag()
                  }}
                  onDragEnd={endDrag}
                >
                  <span className={styles.year}>{showYear ? label(event.year) : ''}</span>
                  <span className={styles.dot} data-selected={isSelected || undefined} aria-hidden="true" />
                  <button
                    type="button"
                    className={styles.card}
                    aria-pressed={isSelected}
                    aria-label={`${eventTitle(event)}, ${label(event.year)}`}
                    aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                    title="Arraste (ou Alt+↑ / Alt+↓) para mudar a ordem dentro do ano"
                    data-drop={drop?.id === event.id ? drop.place : undefined}
                    onClick={() => open({ eventId: event.id })}
                    onKeyDown={(keyEvent) => {
                      if (!keyEvent.altKey || (keyEvent.key !== 'ArrowUp' && keyEvent.key !== 'ArrowDown')) return
                      keyEvent.preventDefault()
                      void reorder(moveByStep(events, event.id, keyEvent.key === 'ArrowUp' ? -1 : 1))
                    }}
                  >
                    <span className={styles.cardText}>
                      <span className={styles.cardTitle}>{eventTitle(event)}</span>
                      {event.when.trim() && <span className={styles.cardWhen}>{event.when.trim()}</span>}
                      {event.notes.trim() && <span className={styles.cardNotes}>{event.notes.trim()}</span>}
                      <CardLinks
                        event={event}
                        characters={characters}
                        places={places}
                        chapters={chapters}
                        onOpenChapter={openChapter}
                      />
                    </span>
                    <span className={styles.grip} aria-hidden="true">
                      <GripIcon size={14} />
                    </span>
                  </button>
                </li>
              )
            })}
            {lastYear !== undefined && (
              <li className={styles.item}>
                <span className={styles.year} />
                <div className={styles.endButtons}>
                  <button type="button" className={styles.addAfter} onClick={() => void add(lastYear)}>
                    <PlusIcon size={14} />
                    Adicionar evento em {label(lastYear)}
                  </button>
                  {storyStart === null && (
                    <button type="button" className={styles.addAfter} onClick={() => void addStart()}>
                      Marcar onde a história começa
                    </button>
                  )}
                </div>
              </li>
            )}
          </ol>
        )}
      </div>

      {selected && (
        <EventPanel
          yearWord={yearWord}
          key={selected.id}
          event={selected}
          characters={characters}
          places={places}
          chapters={chapters}
          status={saver.status}
          focusTitle={selected.id === created}
          onChange={(next) => change(selected, next)}
          onOpenChapter={openChapter}
          onClose={() => open({})}
          onTrash={() => void trash(selected)}
        />
      )}
      {!selected && startOpen && storyStart !== null && (
        <StartPanel
          year={storyStart}
          yearWord={yearWord}
          status={startSaver.status}
          onOpenChapter={openFirstChapter}
          onChange={(year) => {
            setStart(year)
            startSaver.change(year)
          }}
          onClose={() => open({})}
          onRemove={() => void removeStart(storyStart)}
        />
      )}
    </div>
  )
}

interface CardLinksProps {
  event: TimelineEvent
  characters: BookCharacter[]
  places: Place[]
  chapters: ChapterOption[]
  onOpenChapter(chapter: ChapterOption): void
}

/**
 * No cartão: as iniciais dos personagens (uma por cima da outra), os nomes, os lugares
 * ("Lugar · Arken") e as etiquetas dos capítulos, como no design. A etiqueta do capítulo abre o capítulo (o
 * cartão é um botão: ela é um texto clicável; pelo teclado, o painel tem o mesmo).
 */
function CardLinks({ event, characters, places, chapters, onOpenChapter }: CardLinksProps) {
  const people = event.characterIds
    .map((id) => characters.find((character) => character.id === id))
    .filter((character): character is BookCharacter => character !== undefined)
  const linked = event.chapterIds
    .map((id) => chapters.find((chapter) => chapter.id === id))
    .filter((chapter): chapter is ChapterOption => chapter !== undefined)
  const where = event.placeIds
    .map((id) => places.find((place) => place.id === id))
    .filter((place): place is Place => place !== undefined)
  if (people.length === 0 && where.length === 0 && linked.length === 0) return null
  return (
    <span className={styles.cardLinks}>
      {people.length > 0 && (
        <>
          <span className={styles.faces}>
            {people.map((character) => (
              <Avatar key={character.id} id={character.id} name={character.name} portrait={character.portrait} size="tiny" />
            ))}
          </span>
          <span className={styles.names}>{people.map((character) => characterName(character)).join(', ')}</span>
        </>
      )}
      {where.map((place) => (
        <span key={place.id} className={styles.cardPlace}>
          Lugar · {placeName(place)}
        </span>
      ))}
      {linked.map((chapter) => (
        <span
          key={chapter.id}
          className={styles.cardChapter}
          title={`Abrir o ${chapterLabel(chapter, true)}`}
          onClick={(clickEvent) => {
            clickEvent.stopPropagation() // abre o capítulo, sem abrir o painel
            onOpenChapter(chapter)
          }}
        >
          {chapterLabel(chapter)}
        </span>
      ))}
    </span>
  )
}

function toInput(event: TimelineEvent): TimelineEventInput {
  const { title, year, when, notes, characterIds, chapterIds, placeIds } = event
  return { title, year, when, notes, characterIds, chapterIds, placeIds }
}
