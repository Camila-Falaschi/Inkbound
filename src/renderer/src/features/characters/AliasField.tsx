import { useState } from 'react'
import { CloseIcon } from '../../components/icons'
import styles from './CharacterPage.module.css'

// "Também chamado de": os apelidos do personagem como etiquetas. Escrever e apertar
// Enter (ou vírgula) adiciona; sair do campo também. O "×" de cada etiqueta tira.
// Os apelidos servem para achar o personagem no texto (aparições), junto com o nome.

interface Props {
  aliases: string[]
  onChange(aliases: string[]): void
}

export function AliasField({ aliases, onChange }: Props) {
  const [draft, setDraft] = useState('')

  // Junta o que foi escrito aos apelidos (sem repetir e sem os vazios).
  function commit(text: string) {
    const added = text
      .split(',')
      .map((alias) => alias.replace(/\s+/g, ' ').trim())
      .filter((alias) => alias !== '' && !aliases.includes(alias))
    if (added.length > 0) onChange([...aliases, ...new Set(added)])
    setDraft('')
  }

  return (
    <div className={styles.aliases}>
      <span className={styles.aliasesLabel}>Também chamado de</span>
      {aliases.map((alias, index) => (
        <span key={`${alias}:${index}`} className={styles.alias}>
          {alias}
          <button
            type="button"
            className={styles.removeAlias}
            aria-label={`Tirar o apelido “${alias}”`}
            onClick={() => onChange(aliases.filter((_, i) => i !== index))}
          >
            <CloseIcon size={9} />
          </button>
        </span>
      ))}
      <input
        className={styles.aliasInput}
        value={draft}
        maxLength={300}
        placeholder={aliases.length > 0 ? 'mais um…' : 'apelidos, outros nomes…'}
        aria-label="Novo apelido"
        onChange={(event) => {
          const value = event.target.value
          // A vírgula separa: o que veio antes dela vira etiqueta na hora; o resto continua no campo.
          if (value.includes(',')) {
            const parts = value.split(',')
            const rest = parts.pop() ?? ''
            commit(parts.join(','))
            setDraft(rest.trimStart())
          } else {
            setDraft(value)
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            commit(draft)
          }
        }}
        onBlur={() => commit(draft)}
      />
    </div>
  )
}
