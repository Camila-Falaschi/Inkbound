import { useEffect, useState } from 'react'
import type { GuildFlags, GuildName } from '../../../../shared/guild'
import { flagOf } from './flags'
import { GuildDialog } from './GuildDialog'
import { GuildFlag } from './GuildFlag'
import { matchesSearch } from './guildList'
import styles from './NamePicker.module.css'

// "Escolher da Guild", na ficha de um personagem (ajuste 43): os nomes guardados, os ainda não
// usados primeiro. Um nome com variações oferece cada uma. Repetir um nome já usado é permitido:
// a lista só avisa.

interface NamePickerProps {
  /** A ficha aberta: o nome que ela já tem não conta como "já usado". */
  characterId: string
  onChoose(name: string): void
  onClose(): void
}

type State =
  | { status: 'loading' }
  | { status: 'ok'; names: GuildName[]; flags: GuildFlags }
  | { status: 'failed'; message: string }

export function NamePicker({ characterId, onChoose, onClose }: NamePickerProps) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [search, setSearch] = useState('')

  useEffect(() => {
    let current = true
    void window.inkbound
      .getGuild()
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (current) setState(result)
      })
    return () => {
      current = false
    }
  }, [])

  const names =
    state.status === 'ok'
      ? state.names
          .map((name) => ({ ...name, uses: name.uses.filter((use) => use.characterId !== characterId) }))
          .filter((name) => matchesSearch(name, search))
          .sort(
            (a, b) =>
              Number(a.uses.length > 0) - Number(b.uses.length > 0) || a.name.localeCompare(b.name, 'pt-BR')
          )
      : []

  return (
    <GuildDialog label="Escolher um nome da Guild" onClose={onClose}>
      <h2 className={styles.title}>Escolher um nome da Guild</h2>
      <input
        data-first
        type="search"
        className={styles.search}
        value={search}
        placeholder="Nome, origem ou significado"
        aria-label="Procurar um nome"
        onChange={(event) => setSearch(event.target.value)}
      />
      <ul className={styles.list}>
        {state.status === 'ok' &&
          names.map((name) => {
            const meaning = name.origins.map((item) => item.meaning).filter(Boolean).join('; ') || name.note
            return (
              <li key={name.id} className={styles.row}>
                <GuildFlag code={flagOf(name.origins[0]?.origin ?? '', state.flags)} width={46} />
                <div className={styles.text}>
                  <div className={styles.forms}>
                    {[name.name, ...name.variations].map((form) => (
                      <button key={form} type="button" className={styles.form} onClick={() => onChoose(form)}>
                        {form}
                      </button>
                    ))}
                  </div>
                  {meaning && <p className={styles.meaning}>{meaning}</p>}
                </div>
                {name.uses[0] && <span className={styles.used}>já usado em {name.uses[0].bookTitle}</span>}
              </li>
            )
          })}
      </ul>
      {state.status === 'failed' && <p role="alert">Não foi possível ler a Guild. {state.message}</p>}
      {state.status === 'ok' && names.length === 0 && (
        <p className={styles.none}>
          {state.names.length === 0 ? 'Ainda não há nomes na Guild.' : `Nenhum nome encontrado com “${search.trim()}”.`}
        </p>
      )}
    </GuildDialog>
  )
}
