import { useRef, useState } from 'react'
import { splitNames, type GuildNameInput } from '../../../../shared/guild'
import { Button } from '../../components/Button'
import { PlusIcon, ShuffleIcon } from '../../components/icons'
import { isCtrlSaveKey } from '../../lib/keyboard'
import { emptyOrigin, hasDetails, NameFields, type NameDraft } from './NameFields'
import styles from './GuildCapture.module.css'

// O campo do alto da Guild. Fechado, é uma linha com "Sortear um nome" e "Colar uma lista…".
// Ao clicar, abre a origem (a do filtro já vem), o significado, o link e a observação.
// Enter no nome guarda; nos outros campos, Ctrl+Enter.

interface GuildCaptureProps {
  /** A origem do filtro, que já vem preenchida. */
  defaultOrigin: string
  canDraw: boolean
  /** Devolve se guardou. */
  onSave(input: GuildNameInput): Promise<boolean>
  onDraw(): void
  onPaste(): void
}

export function GuildCapture({ defaultOrigin, canDraw, onSave, onDraw, onPaste }: GuildCaptureProps) {
  const [name, setName] = useState('')
  const [draft, setDraft] = useState<NameDraft | null>(null) // null = fechado
  const [saving, setSaving] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const forms = splitNames(name)

  const open = () => setDraft((current) => current ?? { origins: [emptyOrigin(defaultOrigin)], note: '' })

  function close() {
    setName('')
    setDraft(null)
    nameRef.current?.blur()
  }

  async function save() {
    const [first, ...variations] = forms
    if (saving || !first) return
    setSaving(true)
    const saved = await onSave({ name: first, variations, ...(draft ?? { origins: [], note: '' }) })
    setSaving(false)
    // Se falhou, o que ela escreveu continua no campo.
    if (saved) close()
  }

  return (
    <div
      className={styles.capture}
      data-open={draft !== null || undefined}
      onKeyDown={(event) => {
        const enterOnName = event.key === 'Enter' && event.target === nameRef.current && !event.nativeEvent.isComposing
        if (enterOnName || isCtrlSaveKey(event)) {
          event.preventDefault()
          void save()
        } else if (event.key === 'Escape' && draft && name.trim() === '' && !hasDetails(draft)) close()
      }}
      // Saiu do campo sem escrever nada: ele fecha. (Trocar de janela não conta.)
      onBlur={(event) => {
        if (!document.hasFocus() || event.currentTarget.contains(event.relatedTarget)) return
        if (draft && name.trim() === '' && !hasDetails(draft)) setDraft(null)
      }}
    >
      <div className={styles.top}>
        <span className={styles.plus}>
          <PlusIcon size={20} />
        </span>
        <input
          ref={nameRef}
          className={styles.name}
          value={name}
          maxLength={400}
          placeholder="Escreva um nome…"
          aria-label="Nome novo"
          onFocus={open}
          onChange={(event) => setName(event.target.value)}
        />
        {!draft && (
          <>
            {canDraw && (
              <button type="button" className={styles.pill} onClick={onDraw}>
                <ShuffleIcon />
                Sortear um nome
              </button>
            )}
            <button type="button" className={styles.pill} onClick={onPaste}>
              Colar uma lista…
            </button>
          </>
        )}
      </div>

      {draft && (
        <div className={styles.form}>
          <NameFields draft={draft} onChange={setDraft} />
          <div className={styles.actions}>
            <span className={styles.hint}>Só o nome é obrigatório. Variações: Zain / Zayn</span>
            <Button variant="secondary" onClick={close}>
              Cancelar
            </Button>
            <Button onClick={() => void save()} disabled={saving || forms.length === 0}>
              {saving ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
