import { SEPARATOR_FIELD } from '../../lib/em-dash'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Fragment, FragmentInput, Tag } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { isCtrlSaveKey } from '../../lib/keyboard'
import { GrammarFieldBar, GrammarFieldBox, useFieldGrammar } from '../grammar/useFieldGrammar'
import { ExtraField, KindPicker, PLACEHOLDERS } from './FragmentFields'
import { TagPicker, type TagPickerHandle } from './TagPicker'
import styles from './FragmentEditor.module.css'

// Edição de um fragmento, com os mesmos campos do topo do mural, numa folha grande por cima
// da tela, como a das Notas (ajuste 34; antes era dentro do cartão, apertada).
// Ctrl+Enter salva, o Enter sozinho só quebra a linha, Esc ou Cancelar descarta.
// Clicar fora não fecha o formulário (nem salva, nem descarta): nada se perde sem querer.
// O texto tem o corretor (ajuste 25), menos na Palavra, como no campo do topo.

interface FragmentEditorProps {
  fragment: Fragment
  tags: Tag[]
  onCreateTag(name: string): Promise<Tag | null>
  /** Salva e devolve se deu certo. Se não deu, o formulário continua aberto, com o texto. */
  onSave(input: FragmentInput): Promise<boolean>
  /** Fecha o formulário (depois de salvar, ou ao cancelar). */
  onClose(): void
}

export function FragmentEditor({ fragment, tags, onCreateTag, onSave, onClose }: FragmentEditorProps) {
  const [draft, setDraft] = useState<FragmentInput>({
    kind: fragment.kind,
    title: fragment.title,
    text: fragment.text,
    source: fragment.source,
    meaning: fragment.meaning,
    tagIds: fragment.tagIds
  })
  const [saving, setSaving] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const pickerRef = useRef<TagPickerHandle>(null)
  const empty = draft.text.trim() === ''
  const grammar = useFieldGrammar({ field: textRef, text: draft.text, enabled: draft.kind !== 'word' })

  // Ao abrir, o cursor vai para o fim do texto (focus() sozinho deixa no começo).
  // useLayoutEffect: ao sair, o close() roda com a folha ainda na página, e o navegador
  // devolve o foco à folha do fragmento (FragmentSheet).
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const field = textRef.current
    if (!dialog || !field) return
    dialog.showModal()
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
    return () => dialog.close()
  }, [])

  function update(changes: Partial<FragmentInput>) {
    setDraft((previous) => ({ ...previous, ...changes }))
  }

  async function save() {
    if (saving || empty) return
    setSaving(true)
    // Uma tag escrita e ainda não confirmada entra também.
    const tagIds = await (pickerRef.current?.settle() ?? draft.tagIds)
    if (!tagIds) return setSaving(false)
    const saved = await onSave({ ...draft, tagIds })
    setSaving(false)
    if (saved) onClose()
  }

  // Ctrl+Enter em qualquer parte do formulário salva; Esc cancela. stopPropagation: nada em
  // volta recebe esse Esc.
  function onFormKey(event: React.KeyboardEvent) {
    if (isCtrlSaveKey(event)) {
      event.preventDefault()
      void save()
      return
    }
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.editor}
      aria-label="Editar o fragmento"
      onKeyDown={onFormKey}
      // Quem decide o Esc é o onFormKey: num menu do corretor, ele fecha só o menu.
      onCancel={(event) => event.preventDefault()}
      // Se o navegador fechar mesmo assim, a folha do fragmento fica sabendo.
      onClose={() => {
        if (!dialogRef.current?.open) onClose()
      }}
    >
      <input
        className={styles.title}
        value={draft.title}
        placeholder="Título (opcional)"
        aria-label="Título do fragmento"
        onChange={(event) => update({ title: event.target.value })}
      />
      <GrammarFieldBox grammar={grammar}>
        <textarea
          ref={textRef}
          {...SEPARATOR_FIELD}
          className={styles.text}
          value={draft.text}
          placeholder={PLACEHOLDERS[draft.kind]}
          aria-label="Texto do fragmento"
          onChange={(event) => update({ text: event.target.value })}
        />
      </GrammarFieldBox>
      <GrammarFieldBar grammar={grammar} />
      <TagPicker
        ref={pickerRef}
        tags={tags}
        chosen={draft.tagIds}
        onChange={(tagIds) => update({ tagIds })}
        onCreate={onCreateTag}
        onDone={() => textRef.current?.focus()}
      />
      <KindPicker kind={draft.kind} onChange={(kind) => update({ kind })} />
      <ExtraField draft={draft} onChange={update} />
      <div className={styles.actions}>
        <span className={styles.hint}>Ctrl+Enter salva</span>
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={() => void save()} disabled={saving || empty}>
          {saving ? 'Salvando…' : 'Salvar'}
        </Button>
      </div>
    </dialog>
  )
}
