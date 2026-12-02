import { useEffect, useRef, useState } from 'react'
import { characterName, compareCharacters, type BookCharacter } from '../../../../shared/characters'
import { SearchIcon } from '../../components/icons'
import { Avatar } from './Avatar'
import { filterCharacters } from './people'
import styles from './RelationPicker.module.css'

// O quadrinho de "Adicionar relação", aberto pelo "+" da ficha. Dois passos:
// 1. escolher com quem (lista com busca);
// 2. escrever o que o outro é deste ("Para Luna, Kael é: irmão") e, se quiser, o
//    contrário ("Para Kael, Luna é: irmã").
// Enter adiciona; Esc (ou Cancelar) fecha sem mudar nada.

interface Props {
  /** O personagem da ficha aberta. */
  character: BookCharacter
  /** Todos os personagens do livro (o da ficha fica de fora da lista). */
  characters: BookCharacter[]
  /** Cria a relação; devolve se deu certo (se não, o quadrinho continua aberto). */
  onAdd(toId: string, label: string, backLabel: string): Promise<boolean>
  onCancel(): void
}

export function RelationPicker({ character, characters, onAdd, onCancel }: Props) {
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<BookCharacter | null>(null)
  const [label, setLabel] = useState('')
  const [backLabel, setBackLabel] = useState('')
  const [adding, setAdding] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const labelRef = useRef<HTMLInputElement>(null)

  // O cursor vai para a busca e, depois de escolher, para o nome da relação.
  useEffect(() => {
    ;(chosen ? labelRef : searchRef).current?.focus()
  }, [chosen])

  const others = filterCharacters(
    characters.filter((other) => other.id !== character.id),
    search
  ).sort(compareCharacters)
  const thisName = characterName(character)

  async function add() {
    if (!chosen || adding) return
    setAdding(true)
    const added = await onAdd(chosen.id, label, backLabel)
    if (!added) setAdding(false)
  }

  return (
    <div
      className={styles.picker}
      role="dialog"
      aria-label="Adicionar relação"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onCancel()
        }
      }}
    >
      {!chosen && (
        <>
          <span className={styles.title}>Relação de {thisName} com…</span>
          {characters.length < 2 ? (
            <p className={styles.none}>Crie outro personagem para ligar a este.</p>
          ) : (
            <>
              <label className={styles.search}>
                <SearchIcon size={13} />
                <input
                  ref={searchRef}
                  type="search"
                  value={search}
                  placeholder="Buscar personagem"
                  aria-label="Buscar personagem para a relação"
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => {
                    // Enter escolhe o primeiro da lista.
                    if (event.key === 'Enter' && others[0]) {
                      event.preventDefault()
                      setChosen(others[0])
                    }
                  }}
                />
              </label>
              <div className={styles.options}>
                {others.map((other) => (
                  <button key={other.id} type="button" className={styles.option} onClick={() => setChosen(other)}>
                    <Avatar id={other.id} name={other.name} portrait={other.portrait} size="small" />
                    <span className={styles.optionText}>
                      <span>{characterName(other)}</span>
                      {other.role.trim() && <span className={styles.optionRole}>{other.role.trim()}</span>}
                    </span>
                  </button>
                ))}
                {others.length === 0 && <p className={styles.none}>Nenhum personagem com “{search.trim()}”.</p>}
              </div>
            </>
          )}
          <div className={styles.buttons}>
            <button type="button" className={styles.secondary} onClick={onCancel}>
              Cancelar
            </button>
          </div>
        </>
      )}

      {chosen && (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault()
            void add()
          }}
        >
          <div className={styles.chosen}>
            <Avatar id={chosen.id} name={chosen.name} portrait={chosen.portrait} size="small" />
            <span className={styles.chosenName}>{characterName(chosen)}</span>
            <button type="button" className={styles.change} onClick={() => setChosen(null)}>
              Trocar
            </button>
          </div>
          <label className={styles.field}>
            <span>
              Para {thisName}, {characterName(chosen)} é
            </span>
            <input
              ref={labelRef}
              value={label}
              maxLength={300}
              placeholder="irmão, mentora, rival…"
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
          <label className={styles.field}>
            <span>
              Para {characterName(chosen)}, {thisName} é
            </span>
            <input
              value={backLabel}
              maxLength={300}
              placeholder="opcional"
              onChange={(event) => setBackLabel(event.target.value)}
            />
          </label>
          <div className={styles.buttons}>
            <button type="button" className={styles.secondary} onClick={onCancel}>
              Cancelar
            </button>
            <button type="submit" className={styles.primary} disabled={adding}>
              {adding ? 'Adicionando…' : 'Adicionar'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
