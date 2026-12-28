import { SeparatedText } from '../../components/SeparatedText'
import { SEPARATOR_FIELD } from '../../lib/em-dash'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { compareCharacters, type BookCharacter } from '../../../../shared/characters'
import { compareNotes, type Note, type NoteInput } from '../../../../shared/notes'
import { comparePlaces, type Place } from '../../../../shared/places'
import type { TimelineEvent } from '../../../../shared/timeline'
import { CloseIcon, LinkIcon, PlusIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { formatSince } from '../../lib/format'
import { useDraftSaver, type SaveStatus } from '../../lib/useDraftSaver'
import { useNavigation } from '../../navigation/NavigationProvider'
import type { BookRoute } from '../../navigation/routes'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { useMasonryWall } from '../commonplace/useMasonryWall'
import { GrammarFieldBar, GrammarFieldBox, useFieldGrammar } from '../grammar/useFieldGrammar'
import { useStructure } from '../manuscript/StructureProvider'
import { LinkPicker } from '../timeline/LinkPicker'
import { chaptersOf } from '../timeline/timeline'
import { FILTERS, filterNotes, linkItems, linksOf, type LinkItem } from './notes'
import styles from './NotesScreen.module.css'

// Tela "Notas" do livro (design: Notes.dc.html, que chama de "Ideas"). Cartões de papel
// num mural sem buracos, as mais novas primeiro. O cartão mostra só o começo de uma nota
// comprida; clicar abre a nota sozinha, numa folha grande por cima da tela, para ler e
// escrever (ajuste 32; antes o campo era o próprio cartão, apertado). Salva enquanto ela
// escreve; Esc, × ou clicar fora fecha. Uma nota que fica vazia ao fechar é descartada
// sem aviso.
// N2: a nota aberta tem "Ligar a…" (capítulos, personagens, eventos e lugares
// numa busca só); as ligações aparecem no cartão e abrem o que está ligado; os filtros
// do topo ficam na rota.
// A nota aberta tem o corretor (ajuste 40), com o dicionário do livro. O idioma é o palpite
// pelo texto: ela anota em português ideias de um livro em inglês.

type NotesRoute = Extract<BookRoute, { view: 'notes' }>

/** O mural das notas tem até 4 colunas (o do Commonplace, 3). */
const NOTE_COLUMNS = 4

type ListState = { status: 'loading' } | { status: 'ok'; notes: Note[] } | { status: 'failed'; message: string }

export function NotesScreen({ route }: { route: NotesRoute }) {
  const { folderName, state: bookState } = useOpenBook()
  const structure = useStructure()
  const { navigate, replace } = useNavigation()
  const showToast = useToast()
  const wallRef = useMasonryWall<HTMLDivElement>(NOTE_COLUMNS)
  const [list, setList] = useState<ListState>({ status: 'loading' })
  // A nota aberta para escrever (só uma por vez).
  const [editing, setEditing] = useState<string | null>(null)
  const saver = useDraftSaver<Note>(
    (draft) => window.inkbound.saveNote(folderName, draft.id, toInput(draft)),
    'Não foi possível salvar a nota.'
  )

  useEffect(() => {
    let current = true
    void window.inkbound
      .listNotes(folderName)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (current) setList(result.status === 'ok' ? { status: 'ok', notes: [...result.notes].sort(compareNotes) } : result)
      })
    return () => {
      current = false
    }
  }, [folderName])

  // O que pode ser ligado: personagens, eventos e lugares (lidos aqui) e os capítulos
  // (da estrutura do manuscrito, que já está carregada).
  const [characters, setCharacters] = useState<BookCharacter[]>([])
  const [events, setEvents] = useState<TimelineEvent[]>([])
  const [places, setPlaces] = useState<Place[]>([])
  useEffect(() => {
    let current = true
    void Promise.all([
      window.inkbound.listCharacters(folderName).catch(() => null),
      window.inkbound.listTimeline(folderName).catch(() => null),
      window.inkbound.listPlaces(folderName).catch(() => null)
    ]).then(([people, timeline, where]) => {
      if (!current) return
      if (people?.status === 'ok') setCharacters([...people.characters].sort(compareCharacters))
      if (timeline?.status === 'ok') setEvents(timeline.events)
      if (where?.status === 'ok') setPlaces([...where.places].sort(comparePlaces))
    })
    return () => {
      current = false
    }
  }, [folderName])
  const nodes = structure.state.status === 'ok' ? structure.state.nodes : null
  const chapters = useMemo(() => (nodes ? chaptersOf(nodes) : []), [nodes])
  const items = useMemo(
    () => linkItems({ chapters, characters, events, places }),
    [chapters, characters, events, places]
  )

  const notes = list.status === 'ok' ? list.notes : []

  // Saindo da tela com uma nota vazia aberta: ela é descartada também.
  const openNote = notes.find((note) => note.id === editing) ?? null
  const openRef = useRef<Note | null>(null)
  openRef.current = openNote
  useEffect(
    () => () => {
      const note = openRef.current
      if (note && note.body.trim() === '') void window.inkbound.trashNote(folderName, note.id).catch(() => null)
    },
    [folderName]
  )

  const put = useCallback((note: Note) => {
    setList((previous) =>
      previous.status === 'ok'
        ? { status: 'ok', notes: previous.notes.map((item) => (item.id === note.id ? note : item)) }
        : previous
    )
  }, [])
  const remove = useCallback((id: string) => {
    setList((previous) =>
      previous.status === 'ok' ? { status: 'ok', notes: previous.notes.filter((item) => item.id !== id) } : previous
    )
  }, [])

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />

  // A nota aberta continua na tela mesmo que o filtro não a mostre (ela acabou de tirar
  // a ligação que fazia ela aparecer, por exemplo).
  const shown = filterNotes(notes, route.filter, items)
  const visible = openNote && !shown.includes(openNote) ? [openNote, ...shown].sort(compareNotes) : shown

  // Fecha a nota aberta: salva o que falta; se ficou vazia, vai para a lixeira sem aviso.
  async function close() {
    const note = openRef.current
    setEditing(null)
    if (!note) return
    await saver.flush()
    if (note.body.trim() !== '') return
    remove(note.id)
    await window.inkbound.trashNote(folderName, note.id).catch(() => null)
  }

  async function open(id: string) {
    if (id === editing) return
    await close()
    setEditing(id)
  }

  function change(next: Note) {
    put(next)
    saver.change(next)
  }

  async function add() {
    await close()
    const result = await window.inkbound
      .addNote(folderName)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível criar a nota. ${result.message}`, { tone: 'error' })
      return
    }
    setList((previous) =>
      previous.status === 'ok' ? { status: 'ok', notes: [result.note, ...previous.notes].sort(compareNotes) } : previous
    )
    setEditing(result.note.id)
  }

  async function trash(note: Note) {
    setEditing(null)
    await saver.flush()
    const result = await window.inkbound
      .trashNote(folderName, note.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir a nota. ${result.message}`, { tone: 'error' })
      return
    }
    remove(note.id)
    if (note.body.trim() === '') return // vazia: sem aviso
    showToast('A nota foi para a lixeira.', {
      action: {
        label: 'Desfazer',
        onClick: () =>
          void window.inkbound
            .restoreNote(folderName, note.id, result.deletedAt)
            .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
            .then((undone) => {
              if (undone.status !== 'restored') {
                showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
                return
              }
              setList((previous) =>
                previous.status === 'ok'
                  ? { status: 'ok', notes: [...previous.notes, note].sort(compareNotes) }
                  : previous
              )
            })
      }
    })
  }

  // Clicar numa ligação abre o que está ligado (Alt+← volta às notas).
  function openLink(link: LinkItem) {
    void close()
    if (link.kind === 'chapterIds') {
      const sceneId = chapters.find((chapter) => chapter.id === link.id)?.sceneId
      if (sceneId) navigate({ name: 'book', folderName, view: 'manuscript', sceneId })
    } else if (link.kind === 'characterIds') {
      navigate({ name: 'book', folderName, view: 'characters', characterId: link.id })
    } else if (link.kind === 'eventIds') {
      navigate({ name: 'book', folderName, view: 'timeline', eventId: link.id })
    } else {
      navigate({ name: 'book', folderName, view: 'places', placeId: link.id })
    }
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1 className={styles.title}>Notas</h1>
          <p className={styles.subtitle}>Ideias que ainda não estão no manuscrito.</p>
        </div>
        <button type="button" className={styles.newButton} onClick={() => void add()}>
          <PlusIcon size={14} />
          Nova nota
        </button>
      </header>

      {notes.length > 0 && (
        <div role="group" aria-label="Mostrar" className={styles.filters}>
          <button
            type="button"
            className={styles.filter}
            aria-pressed={!route.filter}
            onClick={() => replace({ ...route, filter: undefined })}
          >
            Todas {notes.length}
          </button>
          {FILTERS.map(({ filter, label }) => (
            <button
              key={filter}
              type="button"
              className={styles.filter}
              aria-pressed={route.filter === filter}
              // Clicar de novo no filtro escolhido volta a mostrar todas.
              onClick={() => replace({ ...route, filter: route.filter === filter ? undefined : filter })}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {list.status === 'failed' && <p className={styles.error}>Não foi possível ler as notas. {list.message}</p>}
      {list.status === 'ok' && notes.length === 0 && (
        <p className={styles.empty}>Nenhuma nota ainda. Crie a primeira com “Nova nota”.</p>
      )}
      {notes.length > 0 && visible.length === 0 && <p className={styles.empty}>Nenhuma nota neste filtro.</p>}

      {visible.length > 0 && (
        <div ref={wallRef} className={styles.wall}>
          {visible.map((note) => (
            <button
              key={note.id}
              type="button"
              className={styles.card}
              aria-haspopup="dialog"
              onClick={() => void open(note.id)}
            >
              <span className={styles.body} data-empty={note.body.trim() === '' || undefined}>
                {note.body.trim() ? <SeparatedText text={note.body.trim()} /> : 'Nota vazia'}
              </span>
              <span className={styles.foot}>
                <CardLinks links={linksOf(note, items)} onOpen={openLink} />
                <span className={styles.date}>{sinceLabel(note.createdAt)}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {openNote && (
        <NoteSheet
          key={openNote.id}
          folderName={folderName}
          note={openNote}
          items={items}
          status={saver.status}
          onChange={change}
          onClose={() => void close()}
          onTrash={() => void trash(openNote)}
        />
      )}
    </div>
  )
}

/**
 * As ligações no cartão fechado (como no design: o capítulo em verde, o resto em bege).
 * Clicar abre o que está ligado. O cartão é um botão: elas são textos clicáveis (pelo
 * teclado, o mesmo fica no que está ligado, a um clique da nota).
 */
function CardLinks({ links, onOpen }: { links: LinkItem[]; onOpen(link: LinkItem): void }) {
  if (links.length === 0) return null
  return (
    <span className={styles.links}>
      {links.map((link) => (
        <span
          key={`${link.kind}:${link.id}`}
          className={styles.link}
          data-kind={link.kind}
          title={`Abrir: ${link.label} (${link.kindLabel.toLowerCase()})`}
          onClick={(clickEvent) => {
            clickEvent.stopPropagation() // abre o ligado, sem abrir a nota
            onOpen(link)
          }}
        >
          {link.label}
        </span>
      ))}
    </span>
  )
}

interface NoteSheetProps {
  /** A pasta do livro, para o corretor usar o dicionário dele. */
  folderName: string
  note: Note
  items: LinkItem[]
  status: SaveStatus
  onChange(next: Note): void
  onClose(): void
  onTrash(): void
}

/**
 * A nota aberta: uma folha grande por cima da tela, só com ela, para ler e escrever. O
 * campo ocupa a folha inteira e rola nela; embaixo, as ligações (× tira) e "Ligar a…".
 * É o <dialog> do navegador: escurece o fundo, prende o Tab dentro e, ao fechar, devolve
 * o foco ao cartão. Esc, × ou clicar fora fecha.
 */
function NoteSheet({ folderName, note, items, status, onChange, onClose, onTrash }: NoteSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const linkButtonRef = useRef<HTMLButtonElement>(null)
  const [picking, setPicking] = useState(false)
  const links = linksOf(note, items)
  const grammar = useFieldGrammar({ field: textRef, text: note.body, scope: folderName })

  // Ao abrir, o cursor fica no fim do texto (para continuar escrevendo), mas a folha
  // mostra o começo (para ler). Ao digitar, o navegador rola sozinho até o cursor.
  // useLayoutEffect: ao sair, o close() roda com a folha ainda na página, e só assim o
  // navegador devolve o foco ao cartão.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const text = textRef.current
    if (!dialog || !text) return
    dialog.showModal()
    text.focus({ preventScroll: true })
    text.setSelectionRange(text.value.length, text.value.length)
    text.scrollTop = 0
    return () => dialog.close()
  }, [])

  // Depois de escolher (ou fechar o quadrinho), o cursor volta ao texto: o quadrinho
  // some, e o foco não pode ficar perdido fora da folha. Mas só se o foco não estiver em
  // outra coisa da folha (clicar em "Ligar a…" com o quadrinho aberto fecha e abre de
  // novo, e a busca nova já está com o cursor).
  function backToText() {
    setPicking(false)
    requestAnimationFrame(() => {
      const focused = document.activeElement
      if (!focused || focused === dialogRef.current || !dialogRef.current?.contains(focused)) textRef.current?.focus()
    })
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.sheet}
      aria-label="Nota aberta"
      // Esc: em vez de o navegador fechar sozinho, quem fecha é a tela (que salva antes).
      onCancel={(cancelEvent) => {
        // A janela "O que não é erro" abre dentro da folha, e o React repassa o Esc dela.
        if (cancelEvent.target !== cancelEvent.currentTarget) return
        cancelEvent.preventDefault()
        // Com "Ligar a…" aberto, o Esc fecha só o quadrinho.
        if (picking) backToText()
        else onClose()
      }}
      // Se o navegador fechar mesmo assim (ele só deixa segurar o Esc uma vez), a tela
      // fica sabendo.
      onClose={() => {
        if (!dialogRef.current?.open) onClose()
      }}
      // O fundo escuro conta como o próprio <dialog>; o conteúdo fica todo no .sheetBody.
      // No apertar do botão, e não no clique: selecionar texto e soltar fora não fecha.
      onMouseDown={(mouseEvent) => {
        if (mouseEvent.target === mouseEvent.currentTarget) onClose()
      }}
    >
      <div className={styles.sheetBody}>
        <header className={styles.sheetHead}>
          <span className={styles.sheetTools}>
            <span className={styles.date}>{sinceLabel(note.createdAt)}</span>
            {/* No alto, e não embaixo do campo: o menu abre para baixo e precisa de espaço. */}
            <GrammarFieldBar grammar={grammar} />
          </span>
          <button type="button" className={styles.close} aria-label="Fechar a nota" title="Fechar (Esc)" onClick={onClose}>
            <CloseIcon size={13} />
          </button>
        </header>
        <GrammarFieldBox grammar={grammar} className={styles.textBox}>
          <textarea
            ref={textRef}
            {...SEPARATOR_FIELD}
            className={styles.text}
            value={note.body}
            maxLength={20_000}
            placeholder="Escreva a ideia…"
            aria-label="Texto da nota"
            onChange={(changeEvent) => onChange({ ...note, body: changeEvent.target.value })}
          />
        </GrammarFieldBox>
        {links.length > 0 && (
          <div className={`${styles.links} ${styles.sheetLinks}`}>
            {links.map((link) => (
              <span key={`${link.kind}:${link.id}`} className={styles.link} data-kind={link.kind}>
                {link.label}
                <button
                  type="button"
                  className={styles.unlink}
                  aria-label={`Desligar ${link.label} da nota`}
                  onClick={() => {
                    onChange({ ...note, [link.kind]: note[link.kind].filter((id) => id !== link.id) })
                    // O × some junto com a etiqueta: o cursor volta ao texto, para o foco não
                    // se perder.
                    requestAnimationFrame(() => textRef.current?.focus())
                  }}
                >
                  <CloseIcon size={9} />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className={styles.editFoot}>
          <span className={styles.editButtons}>
            <button
              ref={linkButtonRef}
              type="button"
              className={styles.linkButton}
              aria-expanded={picking}
              onClick={() => (picking ? backToText() : setPicking(true))}
            >
              <LinkIcon size={12} />
              Ligar a…
            </button>
            <button type="button" className={styles.trash} onClick={onTrash}>
              Excluir
            </button>
          </span>
          <span className={styles.status} data-status={status} role="status">
            {status === 'failed' ? 'Não foi possível salvar' : 'Salvando enquanto você escreve'}
          </span>
        </div>
        {picking && (
          <div className={styles.picker}>
            <LinkPicker
              label="Ligar a nota a"
              emptyText="O livro ainda não tem capítulos, personagens, eventos nem lugares."
              options={items
                .filter((item) => !note[item.kind].includes(item.id))
                .map((item) => ({
                  id: `${item.kind}:${item.id}`,
                  label: item.label,
                  hint: item.kindLabel,
                  searchLabel: item.searchLabel
                }))}
              onPick={(key) => {
                const item = items.find((candidate) => `${candidate.kind}:${candidate.id}` === key)
                if (item) onChange({ ...note, [item.kind]: [...note[item.kind], item.id] })
                backToText()
              }}
              onClose={backToText}
              anchor={linkButtonRef}
            />
          </div>
        )}
      </div>
    </dialog>
  )
}

function toInput(note: Note): NoteInput {
  const { body, chapterIds, characterIds, eventIds, placeIds } = note
  return { body, chapterIds, characterIds, eventIds, placeIds }
}

/** "Hoje", "Ontem", "Há 3 dias", "Em 12 de set." */
function sinceLabel(isoDate: string): string {
  const text = formatSince(isoDate)
  return text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1)
}
