import { useEffect, useRef, useState } from 'react'
import { SearchIcon } from '../../components/icons'
import { matchesSearch } from '../../lib/search'
import { Avatar } from '../characters/Avatar'
import styles from './TimelineScreen.module.css'

// O quadrinho de "+ Adicionar" (personagem, lugar) e "+ Ligar" (capítulo) no painel do
// evento, e o "Ligar a…" das notas: uma lista com busca. Clicar (ou Enter, no primeiro da lista) escolhe; Esc ou clicar
// fora fecha.

export interface LinkOption {
  id: string
  label: string
  /** O círculo com a inicial (personagens). */
  avatar?: { id: string; name: string; portrait?: string | null }
  /** O tipo, à direita ("Personagem", "Lugar"), quando a lista mistura tipos. */
  hint?: string
  /** O texto em que a busca procura (sem = o label). */
  searchLabel?: string
}

interface Props {
  /** Para quem usa leitor de tela: "Adicionar personagem ao evento". */
  label: string
  options: LinkOption[]
  /** Quando não há nada para escolher. */
  emptyText: string
  onPick(id: string): void
  onClose(): void
  /** O botão que abre o quadrinho: clicar nele não conta como "clicar fora" (ele mesmo fecha). */
  anchor?: React.RefObject<HTMLElement | null>
}

export function LinkPicker({ label, options, emptyText, onPick, onClose, anchor }: Props) {
  const [search, setSearch] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const shown = search.trim() === '' ? options : options.filter((option) => matchesSearch(option.searchLabel ?? option.label, search))
  const close = useRef(onClose)
  close.current = onClose
  const anchorRef = useRef(anchor)
  anchorRef.current = anchor

  // Ao abrir: o cursor vai para a busca; clicar fora fecha. (Uma vez só, ao abrir.)
  // O foco espera um quadro: dentro do texto (referências), o quadrinho nasce invisível
  // enquanto mede onde vai ficar, e um campo invisível não recebe o cursor.
  useEffect(() => {
    const frame = requestAnimationFrame(() => input.current?.focus())
    function onPointer(event: MouseEvent) {
      if (!(event.target instanceof Node) || box.current?.contains(event.target)) return
      if (anchorRef.current?.current?.contains(event.target)) return
      close.current()
    }
    document.addEventListener('mousedown', onPointer, true)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('mousedown', onPointer, true)
    }
  }, [])

  return (
    <div
      ref={box}
      className={styles.picker}
      role="dialog"
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation() // fecha só o quadrinho, não o painel
          onClose()
        }
      }}
    >
      {options.length === 0 ? (
        <p className={styles.pickerEmpty}>{emptyText}</p>
      ) : (
        <>
          <label className={styles.pickerSearch}>
            <SearchIcon size={13} />
            <input
              ref={input}
              type="search"
              value={search}
              placeholder="Buscar"
              aria-label={`${label}: buscar`}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && shown[0]) {
                  event.preventDefault()
                  onPick(shown[0].id)
                }
              }}
            />
          </label>
          <div className={styles.pickerOptions}>
            {shown.map((option) => (
              <button key={option.id} type="button" className={styles.pickerOption} onClick={() => onPick(option.id)}>
                {option.avatar && <Avatar id={option.avatar.id} name={option.avatar.name} portrait={option.avatar.portrait} size="tiny" />}
                <span>{option.label}</span>
                {option.hint && <span className={styles.pickerHint}>{option.hint}</span>}
              </button>
            ))}
            {shown.length === 0 && <p className={styles.pickerEmpty}>Nada com “{search.trim()}”.</p>}
          </div>
        </>
      )}
    </div>
  )
}
