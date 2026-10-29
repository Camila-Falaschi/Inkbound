import { useEffect, useRef, useState } from 'react'
import type { Fragment, FragmentInput } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { isSaveKey } from '../../lib/keyboard'
import { MoodField } from '../library/MoodField'
import { draftToInput, ExtraField, KindPicker, PLACEHOLDERS, type FragmentDraft } from './FragmentFields'
import styles from './FragmentCard.module.css'

// Edição de um fragmento dentro do próprio cartão, com os mesmos campos do topo do mural.
// Enter salva, Shift+Enter quebra a linha, Esc ou Cancelar descarta.
// Clicar fora não fecha o formulário (nem salva, nem descarta): nada se perde sem querer.

interface FragmentEditorProps {
  fragment: Fragment
  /** Salva e devolve se deu certo. Se não deu, o formulário continua aberto, com o texto. */
  onSave(input: FragmentInput): Promise<boolean>
  /** Fecha o formulário (depois de salvar, ou ao cancelar). */
  onClose(): void
}

export function FragmentEditor({ fragment, onSave, onClose }: FragmentEditorProps) {
  const [draft, setDraft] = useState<FragmentDraft>({
    kind: fragment.kind,
    text: fragment.text,
    source: fragment.source,
    meaning: fragment.meaning,
    moods: fragment.moods,
    moodText: ''
  })
  const [saving, setSaving] = useState(false)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const empty = draft.text.trim() === ''

  // Ao abrir, o cursor vai para o fim do texto (focus() sozinho deixa no começo).
  useEffect(() => {
    const field = textRef.current
    if (!field) return
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
  }, [])

  function update(changes: Partial<FragmentDraft>) {
    setDraft((previous) => ({ ...previous, ...changes }))
  }

  async function save() {
    if (saving || empty) return
    setSaving(true)
    const saved = await onSave(draftToInput(draft))
    setSaving(false)
    if (saved) onClose()
  }

  // Só nos campos de texto: num botão com foco, o Enter aperta o botão.
  function saveOnEnter(event: React.KeyboardEvent) {
    if (!isSaveKey(event)) return
    event.preventDefault()
    void save()
  }

  // Esc em qualquer parte do formulário cancela. stopPropagation: o cartão
  // não recebe esse Esc (lá, Esc tira a seleção).
  function cancelOnEscape(event: React.KeyboardEvent) {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    onClose()
  }

  return (
    <div className={styles.editor} onKeyDown={cancelOnEscape}>
      <textarea
        ref={textRef}
        className={styles.editText}
        value={draft.text}
        placeholder={PLACEHOLDERS[draft.kind]}
        aria-label="Texto do fragmento"
        onChange={(event) => update({ text: event.target.value })}
        onKeyDown={saveOnEnter}
      />
      <KindPicker kind={draft.kind} onChange={(kind) => update({ kind })} />
      <ExtraField draft={draft} onChange={update} onKeyDown={saveOnEnter} />
      <MoodField draft={draft} onChange={update} onSave={() => void save()} />
      <div className={styles.editActions}>
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={() => void save()} disabled={saving || empty}>
          {saving ? 'Salvando…' : 'Salvar'}
        </Button>
      </div>
    </div>
  )
}
