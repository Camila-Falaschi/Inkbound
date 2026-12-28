import { useState } from 'react'
import { findSameName, parseNameList, type GuildName, type GuildNameInput } from '../../../../shared/guild'
import { Button } from '../../components/Button'
import { GuildDialog } from './GuildDialog'
import { OriginInput } from './NameFields'
import styles from './PasteList.module.css'

// Colar uma lista de nomes, um por linha (ajuste 43). Mostra os nomes antes de guardar, para
// ela desmarcar os que não quer, e avisa os que vão se juntar a um que já existe.

interface PasteListProps {
  names: GuildName[]
  defaultOrigin: string
  onSave(inputs: GuildNameInput[]): Promise<boolean>
  onClose(): void
}

export function PasteList({ names, defaultOrigin, onSave, onClose }: PasteListProps) {
  const [text, setText] = useState('')
  const [origin, setOrigin] = useState(defaultOrigin)
  const [detailAs, setDetailAs] = useState<'meaning' | 'note'>('meaning')
  const [skipped, setSkipped] = useState<ReadonlySet<number>>(new Set())
  const [saving, setSaving] = useState(false)

  const lines = parseNameList(text).map(({ names: forms, detail }) => ({ name: forms[0]!, variations: forms.slice(1), detail }))
  const chosen = lines.filter((_, index) => !skipped.has(index))

  async function save() {
    if (saving || chosen.length === 0) return
    setSaving(true)
    const saved = await onSave(
      chosen.map(({ name, variations, detail }) => {
        const meaning = detailAs === 'meaning' ? detail : ''
        return { name, variations, origins: [{ origin, meaning, link: '' }], note: detailAs === 'note' ? detail : '' }
      })
    )
    setSaving(false)
    if (saved) onClose()
  }

  function toggle(index: number) {
    setSkipped((current) => {
      const next = new Set(current)
      if (!next.delete(index)) next.add(index)
      return next
    })
  }

  return (
    <GuildDialog label="Colar uma lista de nomes" closeOutside={text.trim() === ''} onClose={onClose}>
      <h2 className={styles.title}>Colar uma lista de nomes</h2>
      <textarea
        data-first
        className={styles.text}
        value={text}
        placeholder={'Um nome por linha\nLayla / Laila - noite\nSamir'}
        aria-label="Lista de nomes"
        onChange={(event) => {
          setText(event.target.value)
          setSkipped(new Set())
        }}
      />
      <div className={styles.row}>
        <OriginInput label="Origem de todos (opcional)" value={origin} onChange={setOrigin} />
        {lines.some((line) => line.detail !== '') && (
          <div role="group" aria-label="Depois do traço vem" className={styles.detail}>
            Depois do traço vem:
            <button type="button" aria-pressed={detailAs === 'meaning'} onClick={() => setDetailAs('meaning')}>
              o significado
            </button>
            <button type="button" aria-pressed={detailAs === 'note'} onClick={() => setDetailAs('note')}>
              uma observação
            </button>
          </div>
        )}
      </div>

      {lines.length > 0 && (
        <ul className={styles.preview}>
          {lines.map((line, index) => {
            const forms = [line.name, ...line.variations]
            const repeated = findSameName(names, forms) ?? findSameName(lines.slice(0, index), forms)
            return (
              <li key={index}>
                <label className={styles.line}>
                  <input type="checkbox" checked={!skipped.has(index)} onChange={() => toggle(index)} />
                  <span className={styles.name}>{forms.join(' / ')}</span>
                  <span className={styles.meaning}>{line.detail}</span>
                  {repeated && <span className={styles.repeated}>já existe: vai juntar</span>}
                </label>
              </li>
            )
          })}
        </ul>
      )}

      <div className={styles.actions}>
        <span className={styles.hint}>{lines.length > 0 && 'Desmarque os nomes que você não quer guardar.'}</span>
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={() => void save()} disabled={saving || chosen.length === 0}>
          {saving ? 'Guardando…' : chosen.length > 0 ? `Guardar ${chosen.length} ${chosen.length === 1 ? 'nome' : 'nomes'}` : 'Guardar'}
        </Button>
      </div>
    </GuildDialog>
  )
}
