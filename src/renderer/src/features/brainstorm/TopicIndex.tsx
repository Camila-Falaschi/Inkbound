import { useEditorState, type Editor } from '@tiptap/react'
import { useEffect, useRef, useState } from 'react'
import { ChevronIcon, CloseIcon, MoreIcon, SearchIcon } from '../../components/icons'
import { Menu, type MenuEntry } from '../../components/Menu'
import { dropPlace, stepPlace, type Section } from './topics'
import {
  endSearch,
  goToSection,
  moveSection,
  nameSection,
  outlineOf,
  search,
  showAll,
  showOnly,
  stepMatch,
  topicsState
} from './topics-extension'
import styles from './TopicIndex.module.css'

// O índice do Brainstorm (ajuste 39): os temas e as partes, e um campo para procurar.
// Clicar leva até o lugar, e o tema que está no alto da folha fica marcado. Na página dá
// também para ver só um tema e mudar a ordem (arrastando ou pelo menu "⋯"); no painel ao
// lado do manuscrito (só leitura), só ir até ele e procurar.

interface TopicIndexProps {
  editor: Editor
  /** Quanto as barras presas cobrem do alto da área que rola, em px. */
  top: number
  /** O campo de busca, para o Ctrl+F da página. */
  searchRef?: React.RefObject<HTMLInputElement | null>
}

export function TopicIndex({ editor, top, searchRef }: TopicIndexProps) {
  const editable = editor.isEditable
  const { sections, focus } = useEditorState({
    editor,
    selector: ({ editor: current }) => ({ sections: outlineOf(current), focus: topicsState(current.state).focus })
  })
  const { here, jumped } = useSectionInView(editor, sections, top)
  const [menu, setMenu] = useState<{ index: number; at: { x: number; y: number } } | null>(null)
  const [drag, setDrag] = useState<{ index: number; place: number | null } | null>(null)

  function go(index: number) {
    jumped(index)
    goToSection(editor, sections[index]!)
  }

  function move(index: number, place: number | null) {
    if (place !== null) moveSection(editor, sections, index, place)
  }

  // Metade de cima de uma linha = antes dela; metade de baixo = depois.
  function dragOver(event: React.DragEvent, over: number) {
    if (!drag) return
    event.preventDefault()
    const box = event.currentTarget.getBoundingClientRect()
    const place = dropPlace(sections, drag.index, over + (event.clientY > box.top + box.height / 2 ? 1 : 0))
    if (place !== drag.place) setDrag({ ...drag, place })
  }

  function menuItems(index: number): MenuEntry[] {
    const section = sections[index]
    if (!section) return []
    const up = stepPlace(sections, index, -1)
    const down = stepPlace(sections, index, 1)
    return [
      {
        label: section.kind === 'topic' ? 'Ver só este tema' : 'Ver só esta parte',
        onSelect: () => showOnly(editor, section)
      },
      ...(section.kind === 'topic' ? [] : [{ label: 'Dar um título', onSelect: () => nameSection(editor, section) }]),
      'separator',
      { label: 'Mover para cima', disabled: up === null, onSelect: () => move(index, up) },
      { label: 'Mover para baixo', disabled: down === null, onSelect: () => move(index, down) }
    ]
  }

  const focused = focus ? sections.findIndex((section) => section.from >= focus.from && section.from < focus.to) : -1

  return (
    <nav aria-label="Índice do Brainstorm" className={styles.index}>
      <SearchField editor={editor} inputRef={searchRef} />

      {focus && (
        <button type="button" className={styles.showAll} onClick={() => showAll(editor)}>
          ← Ver tudo
        </button>
      )}

      {sections.length === 0 ? (
        <p className={styles.hint}>O índice aparece quando houver texto.</p>
      ) : (
        <ol
          className={styles.list}
          onDragLeave={(event) => {
            const outside = !event.currentTarget.contains(event.relatedTarget as globalThis.Node | null)
            if (drag && outside) setDrag({ ...drag, place: null })
          }}
        >
          {sections.map((section, index) => {
            const hidden = focus !== null && (section.from < focus.from || section.from >= focus.to)
            const atEnd = index === sections.length - 1 && drag?.place === sections.length
            const current = focus ? index === focused : index === here
            return (
              <li
                key={index}
                className={styles.row}
                data-kind={section.kind}
                data-inside={section.inside || undefined}
                data-hidden={hidden || undefined}
                data-drop={drag?.place === index ? 'before' : atEnd ? 'after' : undefined}
                draggable={editable && section.kind !== 'start'}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = 'move'
                  // Um tipo só do app: solto por engano no texto, nada é escrito lá.
                  event.dataTransfer.setData('application/x-inkbound-topic', String(index))
                  setDrag({ index, place: null })
                }}
                onDragOver={(event) => dragOver(event, index)}
                onDrop={(event) => {
                  event.preventDefault()
                  if (drag) move(drag.index, drag.place)
                  setDrag(null)
                }}
                onDragEnd={() => setDrag(null)}
                onContextMenu={(event) => {
                  if (!editable) return
                  event.preventDefault()
                  setMenu({ index, at: { x: event.clientX, y: event.clientY } })
                }}
              >
                <button
                  type="button"
                  className={styles.name}
                  aria-current={current ? 'location' : undefined}
                  title={section.title || undefined}
                  onClick={() => go(index)}
                >
                  {section.title || 'Tema sem título'}
                </button>
                {editable && (
                  <button
                    type="button"
                    className={styles.more}
                    aria-label={`Ações de “${section.title || 'Tema sem título'}”`}
                    title="Ver só este, mover…"
                    onClick={(event) => {
                      const box = event.currentTarget.getBoundingClientRect()
                      setMenu({ index, at: { x: box.left, y: box.bottom + 4 } })
                    }}
                  >
                    <MoreIcon />
                  </button>
                )}
              </li>
            )
          })}
        </ol>
      )}

      {editable && !sections.some((section) => section.kind === 'topic') && (
        <p className={styles.hint}>
          Para criar um tema, ponha o cursor na linha do título e clique em <strong>Tema</strong> na barra (ou Ctrl+T).
        </p>
      )}
      {menu && (
        <Menu label="Ações do tema" at={menu.at} items={menuItems(menu.index)} onClose={() => setMenu(null)} />
      )}
    </nav>
  )
}

/** Procurar dentro do Brainstorm: Enter vai para o próximo, Shift+Enter volta, Esc fecha. */
function SearchField({ editor, inputRef }: { editor: Editor; inputRef?: React.RefObject<HTMLInputElement | null> }) {
  const [text, setText] = useState('')
  const { count, current, focused } = useEditorState({
    editor,
    selector: ({ editor: now }) => {
      const state = topicsState(now.state)
      return { count: state.matches.length, current: state.current, focused: state.focus !== null }
    }
  })

  // Ao fechar o índice, os destaques da busca saem do texto.
  useEffect(
    () => () => {
      if (!editor.isDestroyed && topicsState(editor.state).query !== '') search(editor, '')
    },
    [editor]
  )

  function close() {
    setText('')
    endSearch(editor)
  }

  return (
    <div className={styles.search}>
      <div className={styles.field}>
        <SearchIcon />
        <input
          ref={inputRef}
          type="text"
          value={text}
          placeholder={focused ? 'Procurar neste tema' : 'Procurar'}
          aria-label="Procurar no Brainstorm"
          onChange={(event) => {
            setText(event.target.value)
            search(editor, event.target.value)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              stepMatch(editor, event.shiftKey ? -1 : 1)
            } else if (event.key === 'Escape' && text !== '') {
              event.preventDefault()
              event.stopPropagation()
              close()
            }
          }}
        />
        {text !== '' && (
          <button type="button" className={styles.small} aria-label="Limpar a busca" title="Limpar (Esc)" onClick={close}>
            <CloseIcon />
          </button>
        )}
      </div>
      {text.trim() !== '' && (
        <div className={styles.found}>
          <span role="status">{count === 0 ? 'Nada encontrado' : `${current + 1} de ${count}`}</span>
          <button
            type="button"
            className={`${styles.small} ${styles.up}`}
            aria-label="Resultado anterior"
            title="Anterior (Shift+Enter)"
            disabled={count === 0}
            onClick={() => stepMatch(editor, -1)}
          >
            <ChevronIcon />
          </button>
          <button
            type="button"
            className={`${styles.small} ${styles.down}`}
            aria-label="Próximo resultado"
            title="Próximo (Enter)"
            disabled={count === 0}
            onClick={() => stepMatch(editor, 1)}
          >
            <ChevronIcon />
          </button>
        </div>
      )}
    </div>
  )
}

/** A área com rolagem em volta do texto. */
function scrollerOf(element: HTMLElement): HTMLElement {
  let parent = element.parentElement
  while (parent && !/auto|scroll/.test(getComputedStyle(parent).overflowY)) parent = parent.parentElement
  return parent ?? document.documentElement
}

/**
 * Qual tema ou parte está no alto da folha (o último que já passou de lá). Depois de um
 * clique no índice, vale o clicado, mesmo perto do fim do texto, onde ele não chega ao
 * alto; a primeira rolagem da pessoa volta a mandar.
 */
function useSectionInView(editor: Editor, sections: Section[], top: number) {
  const [here, setHere] = useState(0)
  const latest = useRef(sections)
  latest.current = sections
  const holdUntil = useRef(0)

  useEffect(() => {
    const scroller = scrollerOf(editor.view.dom)
    let frame = 0
    function read() {
      frame = 0
      if (editor.isDestroyed || performance.now() < holdUntil.current) return
      const line = scroller.getBoundingClientRect().top + top + 40
      let found = 0
      latest.current.forEach((section, index) => {
        const element = editor.view.nodeDOM(section.from)
        if (element instanceof HTMLElement && element.getClientRects().length > 0 && element.getBoundingClientRect().top <= line) {
          found = index
        }
      })
      setHere(found)
    }
    function schedule() {
      if (frame === 0) frame = requestAnimationFrame(read)
    }
    schedule()
    scroller.addEventListener('scroll', schedule, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      scroller.removeEventListener('scroll', schedule)
    }
  }, [editor, top, sections.length])

  function jumped(index: number) {
    holdUntil.current = performance.now() + 300 // a rolagem do próprio clique não conta
    setHere(index)
  }
  return { here, jumped }
}
