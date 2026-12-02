import { useEffect, useMemo, useRef, useState } from 'react'
import { compareCharacters, type BookCharacter } from '../../../../shared/characters'
import type { Note } from '../../../../shared/notes'
import { comparePlaces, type Place } from '../../../../shared/places'
import type { TextHit } from '../../../../shared/quick-jump'
import type { TimelineEvent } from '../../../../shared/timeline'
import { SearchIcon } from '../../components/icons'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { afterPendingSaves } from '../manuscript/open-text'
import { useStructure } from '../manuscript/StructureProvider'
import { referenceTargets } from '../references/targets'
import { nameItems, textItems, type JumpData, type JumpItem } from './items'
import styles from './QuickJump.module.css'

// Busca rápida (Ctrl+K, do design: States.dc.html, "Quick jump"), dentro de um livro
// aberto: uma janelinha com um campo; digitando parte de um nome, ela mostra capítulos,
// cenas, personagens, lugares, eventos e notas e, a partir de 3 letras, os trechos do
// manuscrito (no idioma escolhido) onde aquilo aparece. ↑/↓ escolhem, Enter abre, Esc
// fecha. Abrir um trecho leva ao capítulo, rolado até ele e com ele marcado.

/** Espera esse tempo sem digitar antes de procurar no texto (que lê o livro inteiro). */
const TEXT_DELAY = 220

export function QuickJump() {
  const [open, setOpen] = useState(false)

  // Ctrl+K abre (de qualquer tela do livro); de novo, fecha.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey && !event.shiftKey && !event.altKey && event.code === 'KeyK') {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return open ? <JumpDialog onClose={() => setOpen(false)} /> : null
}

function JumpDialog({ onClose }: { onClose(): void }) {
  const { folderName } = useOpenBook()
  const structure = useStructure()
  const { navigate } = useNavigation()
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [lists, setLists] = useState<Omit<JumpData, 'targets'>>({ characters: [], places: [], events: [], notes: [], yearWord: '' })
  const [hits, setHits] = useState<TextHit[]>([])

  // Ao abrir: o cursor vai para o campo, e as listas do livro são lidas (uma vez).
  useEffect(() => {
    input.current?.focus()
    let current = true
    void Promise.all([
      window.inkbound.listCharacters(folderName).catch(() => null),
      window.inkbound.listPlaces(folderName).catch(() => null),
      window.inkbound.listTimeline(folderName).catch(() => null),
      window.inkbound.listNotes(folderName).catch(() => null)
    ]).then(([people, where, timeline, notes]) => {
      if (!current) return
      setLists({
        characters: people?.status === 'ok' ? [...people.characters].sort(compareCharacters) : ([] as BookCharacter[]),
        places: where?.status === 'ok' ? [...where.places].sort(comparePlaces) : ([] as Place[]),
        events: timeline?.status === 'ok' ? timeline.events : ([] as TimelineEvent[]),
        notes: notes?.status === 'ok' ? notes.notes : ([] as Note[]),
        yearWord: timeline?.status === 'ok' ? timeline.yearWord : ''
      })
    })
    return () => {
      current = false
    }
  }, [folderName])

  // O texto do manuscrito: depois de uma pausa, a partir de 3 letras. Espera algum
  // salvamento que ainda esteja a caminho, para achar o que acabou de ser escrito.
  const language = structure.language
  useEffect(() => {
    if (!language || query.trim().length < 3) {
      setHits([])
      return
    }
    let current = true
    const timer = window.setTimeout(() => {
      void afterPendingSaves()
        .then(() => window.inkbound.searchText(folderName, language, query))
        .catch(() => null)
        .then((result) => {
          if (current) setHits(result?.status === 'ok' ? result.hits : [])
        })
    }, TEXT_DELAY)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [folderName, language, query])

  const nodes = structure.state.status === 'ok' ? structure.state.nodes : null
  const targets = useMemo(() => (nodes ? referenceTargets(nodes) : []), [nodes])
  const items: JumpItem[] = [...nameItems({ targets, ...lists }, query), ...textItems(hits, query)]
  const chosen = Math.min(active, Math.max(items.length - 1, 0))

  function go(item: JumpItem) {
    onClose()
    const { target } = item
    if (target.view === 'manuscript') {
      navigate({
        name: 'book',
        folderName,
        view: 'manuscript',
        sceneId: target.sceneId,
        findText: target.findText,
        findParagraph: target.findParagraph
      })
    } else if (target.view === 'characters') {
      navigate({ name: 'book', folderName, view: 'characters', characterId: target.characterId })
    } else if (target.view === 'places') {
      navigate({ name: 'book', folderName, view: 'places', placeId: target.placeId })
    } else if (target.view === 'timeline') {
      navigate({ name: 'book', folderName, view: 'timeline', eventId: target.eventId })
    } else {
      navigate({ name: 'book', folderName, view: 'notes' })
    }
  }

  return (
    <div className={styles.backdrop} onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label="Ir para"
        className={styles.dialog}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onClose()
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            const step = event.key === 'ArrowDown' ? 1 : -1
            setActive((chosen + step + items.length) % Math.max(items.length, 1))
          } else if (event.key === 'Enter' && items[chosen]) {
            event.preventDefault()
            go(items[chosen]!)
          }
        }}
      >
        <label className={styles.search}>
          <SearchIcon size={15} />
          <input
            ref={input}
            type="search"
            value={query}
            placeholder="Ir para um capítulo, personagem, lugar, evento, nota ou trecho…"
            aria-label="Ir para"
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
          />
          <kbd className={styles.key}>Esc</kbd>
        </label>
        {query.trim() !== '' && (
          <ul className={styles.results} role="listbox" aria-label="Resultados">
            {items.map((item, index) => (
              <li key={item.key} role="option" aria-selected={index === chosen}>
                <button
                  type="button"
                  className={styles.result}
                  data-active={index === chosen || undefined}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => go(item)}
                >
                  <span className={item.isText ? styles.textLabel : styles.label}>
                    {item.isText ? `“${item.label}”` : item.label}
                  </span>
                  <span className={styles.hint}>{index === chosen ? 'Enter' : item.hint}</span>
                </button>
              </li>
            ))}
            {items.length === 0 && <li className={styles.none}>Nada com “{query.trim()}”.</li>}
          </ul>
        )}
      </div>
    </div>
  )
}
