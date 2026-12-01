import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { compareNotes, type Note } from '../../../../shared/notes'
import { PlusIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { formatSince } from '../../lib/format'
import { useDraftSaver, type SaveStatus } from '../../lib/useDraftSaver'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import styles from './NotesScreen.module.css'

// Tela "Notas" do livro (design: Notes.dc.html, que chama de "Ideas"). Cartões de papel
// numa grade, as mais novas primeiro. Clicar num cartão transforma ele em campo de
// texto ali mesmo, salvo enquanto ela escreve; Esc ou clicar fora fecha. Uma nota que
// fica vazia ao fechar é descartada sem aviso. As ligações ("Ligar a…") são do N2.

type ListState = { status: 'loading' } | { status: 'ok'; notes: Note[] } | { status: 'failed'; message: string }

export function NotesScreen() {
  const { folderName, state: bookState } = useOpenBook()
  const showToast = useToast()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  // A nota aberta para escrever (só uma por vez).
  const [editing, setEditing] = useState<string | null>(null)
  const saver = useDraftSaver<Note>(
    (draft) => window.inkbound.saveNote(folderName, draft.id, draft.body),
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

      {list.status === 'failed' && <p className={styles.error}>Não foi possível ler as notas. {list.message}</p>}
      {list.status === 'ok' && notes.length === 0 && (
        <p className={styles.empty}>Nenhuma nota ainda. Crie a primeira com “Nova nota”.</p>
      )}

      {notes.length > 0 && (
        <div className={styles.grid}>
          {notes.map((note) =>
            note.id === editing ? (
              <NoteEditor
                key={note.id}
                note={note}
                status={saver.status}
                onChange={(body) => {
                  const next = { ...note, body }
                  put(next)
                  saver.change(next)
                }}
                onClose={() => void close()}
                onTrash={() => void trash(note)}
              />
            ) : (
              <button key={note.id} type="button" className={styles.card} onClick={() => void open(note.id)}>
                <span className={styles.body} data-empty={note.body.trim() === '' || undefined}>
                  {note.body.trim() || 'Nota vazia'}
                </span>
                <span className={styles.date}>{sinceLabel(note.createdAt)}</span>
              </button>
            )
          )}
        </div>
      )}
    </div>
  )
}

interface NoteEditorProps {
  note: Note
  status: SaveStatus
  onChange(body: string): void
  onClose(): void
  onTrash(): void
}

/**
 * O cartão em edição (o "note being edited" do design): o texto vira um campo que
 * cresce com o que ela escreve. Esc ou clicar fora do cartão fecha.
 */
function NoteEditor({ note, status, onChange, onClose, onTrash }: NoteEditorProps) {
  const textRef = useRef<HTMLTextAreaElement>(null)

  // O cursor vai para o fim do texto ao abrir.
  useEffect(() => {
    const text = textRef.current
    if (!text) return
    text.focus()
    text.setSelectionRange(text.value.length, text.value.length)
  }, [])

  // O campo cresce com o texto (sem barra de rolagem dentro do cartão).
  useLayoutEffect(() => {
    const text = textRef.current
    if (!text) return
    text.style.height = 'auto'
    text.style.height = `${text.scrollHeight}px`
  }, [note.body])

  return (
    <article
      className={styles.editing}
      aria-label="Nota em edição"
      onBlur={(blurEvent) => {
        // Clicar em outra coisa dentro do cartão (o "Excluir") não fecha.
        if (!blurEvent.currentTarget.contains(blurEvent.relatedTarget)) onClose()
      }}
      onKeyDown={(keyEvent) => {
        if (keyEvent.key === 'Escape') {
          keyEvent.preventDefault()
          onClose()
        }
      }}
    >
      <textarea
        ref={textRef}
        className={styles.text}
        value={note.body}
        rows={3}
        maxLength={20_000}
        placeholder="Escreva a ideia…"
        aria-label="Texto da nota"
        onChange={(changeEvent) => onChange(changeEvent.target.value)}
      />
      <div className={styles.editFoot}>
        <button type="button" className={styles.trash} onClick={onTrash}>
          Excluir
        </button>
        <span className={styles.status} data-status={status} role="status">
          {status === 'failed' ? 'Não foi possível salvar' : 'Salvando enquanto você escreve'}
        </span>
      </div>
    </article>
  )
}

/** "Hoje", "Ontem", "Há 3 dias", "Em 12 de set." */
function sinceLabel(isoDate: string): string {
  const text = formatSince(isoDate)
  return text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1)
}
