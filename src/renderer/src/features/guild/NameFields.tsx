import type { NameOrigin } from '../../../../shared/guild'
import styles from './NameFields.module.css'

// As origens (cada uma com o próprio significado e link) e a observação de um nome. É o mesmo
// formulário no campo do alto da Guild e em "Editar". Só o nome é obrigatório.

export interface NameDraft {
  origins: NameOrigin[]
  note: string
}

export const emptyOrigin = (origin = ''): NameOrigin => ({ origin, meaning: '', link: '' })

/** Há algo escrito além da origem? (a origem do filtro já vem preenchida) */
export const hasDetails = (draft: NameDraft) =>
  draft.note.trim() !== '' || draft.origins.some((item) => item.meaning.trim() !== '' || item.link.trim() !== '')

interface NameFieldsProps {
  draft: NameDraft
  onChange(draft: NameDraft): void
}

export function NameFields({ draft, onChange }: NameFieldsProps) {
  const setOrigin = (index: number, changes: Partial<NameOrigin>) =>
    onChange({ ...draft, origins: draft.origins.map((item, i) => (i === index ? { ...item, ...changes } : item)) })

  return (
    <div className={styles.fields}>
      {draft.origins.map((item, index) => (
        <div key={index} role="group" aria-label={`Origem ${index + 1}`} className={styles.origin}>
          <div className={styles.side}>
            <OriginInput
              label="Origem"
              value={item.origin}
              // Uma origem acrescentada agora já recebe o cursor.
              autoFocus={index > 0 && index === draft.origins.length - 1 && item.origin === ''}
              onChange={(origin) => setOrigin(index, { origin })}
            />
            <label className={styles.field}>
              Link do dicionário
              {/* type url: o app não troca "--" por travessão num endereço. */}
              <input
                type="url"
                value={item.link}
                maxLength={2000}
                placeholder="https://…"
                spellCheck={false}
                onChange={(event) => setOrigin(index, { link: event.target.value })}
              />
            </label>
          </div>
          <label className={styles.field}>
            Significado
            <textarea
                  value={item.meaning}
              placeholder="O que esse nome quer dizer nessa origem"
              onChange={(event) => setOrigin(index, { meaning: event.target.value })}
            />
          </label>
          {draft.origins.length > 1 && (
            <button
              type="button"
              className={styles.remove}
              onClick={() => onChange({ ...draft, origins: draft.origins.filter((_, i) => i !== index) })}
            >
              Tirar esta origem
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        className={styles.more}
        onClick={() => onChange({ ...draft, origins: [...draft.origins, emptyOrigin()] })}
      >
        + Outra origem
      </button>
      <label className={`${styles.field} ${styles.note}`}>
        Observação
        <textarea
          value={draft.note}
          placeholder="Uma ideia de personagem, uma lembrança…"
          onChange={(event) => onChange({ ...draft, note: event.target.value })}
        />
      </label>
    </div>
  )
}

interface OriginInputProps {
  label: string
  value: string
  autoFocus?: boolean
  onChange(value: string): void
}

/** O campo da origem, com sugestões do navegador (a lista fica em GuildScreen, uma só). */
export function OriginInput({ label, value, autoFocus, onChange }: OriginInputProps) {
  return (
    <label className={styles.field}>
      {label}
      <input
        value={value}
        list={ORIGIN_LIST_ID}
        maxLength={60}
        autoFocus={autoFocus}
        placeholder="Árabe, Japonesa…"
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

export const ORIGIN_LIST_ID = 'guild-origins'
