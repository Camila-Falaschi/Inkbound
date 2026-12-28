import { SEPARATOR_FIELD } from '../../lib/em-dash'
import { useRef, useState } from 'react'
import type { AddFragmentResult, Fragment, FragmentInput, FragmentKind, Tag } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { PlusIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { isCtrlSaveKey } from '../../lib/keyboard'
import { GrammarFieldBar, GrammarFieldBox, useFieldGrammar } from '../grammar/useFieldGrammar'
import { EMPTY_DRAFT, ExtraField, KindPicker, PLACEHOLDERS } from './FragmentFields'
import { TagPicker, type TagPickerHandle } from './TagPicker'
import styles from './FragmentCapture.module.css'

// Campo do topo do mural, para escrever um fragmento e guardar (design: Commonplace.dc.html).
// Fechado, é uma linha. Ao clicar, ele cresce e mostra o título (opcional), as tags (a que
// está escolhida no mural já vem marcada), o tipo (Frase vem marcada) e, na citação e na
// palavra, o campo extra (Fonte, Significado). Ctrl+Enter guarda; o Enter sozinho só quebra a linha
// (ajuste 34).
// O texto tem o corretor (ajuste 25), menos na Palavra: ela guarda justamente as raras.

interface FragmentCaptureProps {
  tags: Tag[]
  /** A tag escolhida no mural, que já vem marcada (até ela mexer nas tags deste fragmento). */
  defaultTagIds: number[]
  onCreateTag(name: string): Promise<Tag | null>
  onAdded(fragment: Fragment): void
}

export function FragmentCapture({ tags, defaultTagIds, onCreateTag, onAdded }: FragmentCaptureProps) {
  const showToast = useToast()
  const [draft, setDraft] = useState<FragmentInput>(EMPTY_DRAFT)
  const [saving, setSaving] = useState(false)
  // As tags escolhidas; null = ainda não mexeu nelas (valem as do mural).
  const [chosenTags, setChosenTags] = useState<number[] | null>(null)
  const tagIds = chosenTags ?? defaultTagIds
  const textRef = useRef<HTMLTextAreaElement>(null)
  const pickerRef = useRef<TagPickerHandle>(null)
  const empty = draft.text.trim() === ''
  const grammar = useFieldGrammar({ field: textRef, text: draft.text, enabled: draft.kind !== 'word' })

  function update(changes: Partial<FragmentInput>) {
    setDraft((previous) => ({ ...previous, ...changes }))
  }

  async function save() {
    if (saving || empty) return
    setSaving(true)
    // Uma tag escrita e ainda não confirmada entra também.
    const settled = await (pickerRef.current?.settle() ?? tagIds)
    if (!settled) return setSaving(false)
    const result: AddFragmentResult = await window.inkbound
      .addFragment({ ...draft, tagIds: settled })
      .catch((error: unknown) => ({ status: 'failed', message: String(error) }))
    setSaving(false)
    if (result.status === 'failed') {
      // O texto continua no campo, para tentar de novo.
      showToast(`Não foi possível guardar. ${result.message}`, { tone: 'error' })
      return
    }
    // Pronto para o próximo: campo limpo, de volta a Frase, cursor no campo.
    setDraft(EMPTY_DRAFT)
    setChosenTags(null)
    textRef.current?.focus()
    onAdded(result.fragment)
  }

  function saveOnCtrlEnter(event: React.KeyboardEvent) {
    if (!isCtrlSaveKey(event)) return
    event.preventDefault()
    void save()
  }

  function chooseKind(kind: FragmentKind) {
    update({ kind })
    textRef.current?.focus()
  }

  return (
    // data-filled: com texto escrito, a linha de baixo continua aberta mesmo fora do campo.
    <div className={styles.capture} data-filled={!empty || draft.title !== '' || undefined} onKeyDown={saveOnCtrlEnter}>
      <div className={styles.main}>
        <span className={styles.plus}>
          <PlusIcon />
        </span>
        <div className={styles.fields}>
          <input
            className={styles.title}
            value={draft.title}
            placeholder="Título (opcional)"
            aria-label="Título do fragmento"
            onChange={(event) => update({ title: event.target.value })}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.ctrlKey) return
              event.preventDefault()
              textRef.current?.focus()
            }}
          />
          <GrammarFieldBox grammar={grammar} className={styles.textBox}>
            <textarea
              ref={textRef}
              rows={1}
              {...SEPARATOR_FIELD}
              className={styles.text}
              value={draft.text}
              placeholder={PLACEHOLDERS[draft.kind]}
              aria-label="Novo fragmento"
              onChange={(event) => update({ text: event.target.value })}
            />
          </GrammarFieldBox>
        </div>
      </div>

      <div className={styles.options}>
        <TagPicker
          ref={pickerRef}
          tags={tags}
          chosen={tagIds}
          onChange={setChosenTags}
          onCreate={onCreateTag}
          onDone={() => textRef.current?.focus()}
        />
        <div className={styles.row}>
          <KindPicker kind={draft.kind} onChange={chooseKind} />
          <ExtraField draft={draft} onChange={update} />
          <GrammarFieldBar grammar={grammar} />
          <span className={styles.hint}>Ctrl+Enter guarda</span>
          <Button onClick={() => void save()} disabled={saving || empty}>
            {saving ? 'Guardando…' : 'Guardar'}
          </Button>
        </div>
      </div>
    </div>
  )
}
