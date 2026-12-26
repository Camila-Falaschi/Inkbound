import { SEPARATOR_FIELD } from '../../lib/em-dash'
import { useRef, useState } from 'react'
import type { AddFragmentResult, Fragment, FragmentInput, FragmentKind } from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { PlusIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { isCtrlSaveKey } from '../../lib/keyboard'
import { GrammarFieldBar, GrammarFieldBox, useFieldGrammar } from '../grammar/useFieldGrammar'
import { EMPTY_DRAFT, ExtraField, KindPicker, PLACEHOLDERS } from './FragmentFields'
import styles from './FragmentCapture.module.css'

// Campo do topo do mural, para escrever um fragmento e guardar (design: Commonplace.dc.html).
// O design só mostra o campo. Ao clicar nele, aparece embaixo a escolha do tipo
// (Frase vem marcada), na citação e na palavra o campo extra (Fonte, Significado)
// e os humores. Ctrl+Enter guarda; o Enter sozinho só quebra a linha
// (ajuste 34).
// O texto tem o corretor (ajuste 25), menos na Palavra: ela guarda justamente as raras.

export function FragmentCapture({ onAdded }: { onAdded(fragment: Fragment): void }) {
  const showToast = useToast()
  const [draft, setDraft] = useState<FragmentInput>(EMPTY_DRAFT)
  const [saving, setSaving] = useState(false)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const empty = draft.text.trim() === ''
  const grammar = useFieldGrammar({ field: textRef, text: draft.text, enabled: draft.kind !== 'word' })

  function update(changes: Partial<FragmentInput>) {
    setDraft((previous) => ({ ...previous, ...changes }))
  }

  async function save() {
    if (saving || empty) return
    setSaving(true)
    const result: AddFragmentResult = await window.inkbound
      .addFragment(draft)
      .catch((error: unknown) => ({ status: 'failed', message: String(error) }))
    setSaving(false)
    if (result.status === 'failed') {
      // O texto continua no campo, para tentar de novo.
      showToast(`Não foi possível guardar. ${result.message}`, { tone: 'error' })
      return
    }
    // Pronto para o próximo: campo limpo, de volta a Frase, sem humores, cursor no campo.
    setDraft(EMPTY_DRAFT)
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
    <div className={styles.capture} data-filled={!empty || undefined} onKeyDown={saveOnCtrlEnter}>
      <div className={styles.main}>
        <span className={styles.plus}>
          <PlusIcon />
        </span>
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

      <div className={styles.options}>
        <div className={styles.row}>
          <KindPicker kind={draft.kind} onChange={chooseKind} />
          <ExtraField draft={draft} onChange={update} />
        </div>
        <div className={styles.row}>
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
