import { useRef, useState } from 'react'
import {
  FRAGMENT_KINDS,
  type AddFragmentResult,
  type Fragment,
  type FragmentKind
} from '../../../../shared/library-data'
import { Button } from '../../components/Button'
import { PlusIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { KIND_LABELS } from './kinds'
import styles from './FragmentCapture.module.css'

// Campo do topo do mural, para escrever um fragmento e guardar (design: Commonplace.dc.html).
// O design só mostra o campo. Ao clicar nele, aparece embaixo a escolha do tipo
// (Frase vem marcada) e, na citação e na palavra, o campo extra (Fonte, Significado).
// Enter guarda; Shift+Enter quebra a linha (um diálogo pode ter duas falas).

const PLACEHOLDERS: Record<FragmentKind, string> = {
  phrase: 'Escreva alguma coisa…',
  quote: 'Escreva a citação…',
  word: 'Escreva a palavra…',
  music: 'Descreva a música…'
}

export function FragmentCapture({ onAdded }: { onAdded(fragment: Fragment): void }) {
  const showToast = useToast()
  const [kind, setKind] = useState<FragmentKind>('phrase')
  const [text, setText] = useState('')
  const [source, setSource] = useState('')
  const [meaning, setMeaning] = useState('')
  const [saving, setSaving] = useState(false)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const empty = text.trim() === ''

  async function save() {
    if (saving || empty) return
    setSaving(true)
    const result: AddFragmentResult = await window.inkbound
      .addFragment({ kind, text, source, meaning })
      .catch((error: unknown) => ({ status: 'failed', message: String(error) }))
    setSaving(false)
    if (result.status === 'failed') {
      // O texto continua no campo, para tentar de novo.
      showToast(`Não foi possível guardar. ${result.message}`, { tone: 'error' })
      return
    }
    // Pronto para o próximo: campo limpo, de volta a Frase, cursor no campo.
    setText('')
    setSource('')
    setMeaning('')
    setKind('phrase')
    textRef.current?.focus()
    onAdded(result.fragment)
  }

  // Enter guarda; com Shift, o navegador quebra a linha como sempre.
  // isComposing: o Enter que confirma um caractere composto não guarda.
  function saveOnEnter(event: React.KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    void save()
  }

  function chooseKind(next: FragmentKind) {
    setKind(next)
    textRef.current?.focus()
  }

  return (
    // data-filled: com texto escrito, a linha de baixo continua aberta mesmo fora do campo.
    <div className={styles.capture} data-filled={!empty || undefined}>
      <div className={styles.main}>
        <span className={styles.plus}>
          <PlusIcon />
        </span>
        <textarea
          ref={textRef}
          rows={1}
          className={styles.text}
          value={text}
          placeholder={PLACEHOLDERS[kind]}
          aria-label="Novo fragmento"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={saveOnEnter}
        />
      </div>

      <div className={styles.options}>
        <div role="group" aria-label="Tipo do fragmento" className={styles.kinds}>
          {FRAGMENT_KINDS.map((option) => (
            <button
              key={option}
              type="button"
              className={styles.kind}
              aria-pressed={option === kind}
              onClick={() => chooseKind(option)}
            >
              {KIND_LABELS[option]}
            </button>
          ))}
        </div>
        {kind === 'quote' && (
          <input
            className={styles.extra}
            value={source}
            placeholder="Fonte: quem disse ou escreveu"
            aria-label="Fonte"
            onChange={(event) => setSource(event.target.value)}
            onKeyDown={saveOnEnter}
          />
        )}
        {kind === 'word' && (
          <input
            className={styles.extra}
            value={meaning}
            placeholder="Significado"
            aria-label="Significado"
            onChange={(event) => setMeaning(event.target.value)}
            onKeyDown={saveOnEnter}
          />
        )}
        <span className={styles.hint}>Enter guarda · Shift+Enter quebra a linha</span>
        <Button onClick={() => void save()} disabled={saving || empty}>
          {saving ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </div>
  )
}
