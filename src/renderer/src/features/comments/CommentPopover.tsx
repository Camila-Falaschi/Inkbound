import { useEffect, useRef, useState } from 'react'
import { COMMENT_KINDS, type BookComment, type CommentKind } from '../../../../shared/comments'
import { CloseIcon } from '../../components/icons'
import { formatSince } from '../../lib/format'
import { isSaveKey } from '../../lib/keyboard'
import { commentKindColor, COMMENT_KIND_LABELS } from './kinds'
import styles from './CommentPopover.module.css'

// Os quadrinhos dos comentários, logo abaixo do trecho (design: CommentAdd.dc.html):
// o de escrever (comentário novo ou edição) e o de ver um comentário do texto.
// Quem decide onde ficam e o que acontece ao salvar é o useCommenting.

interface ComposerProps {
  /** O trecho comentado, para mostrar em cima. */
  quote: string
  initial?: { kind: CommentKind; body: string }
  /** Salva; devolve se deu certo (se não, o quadrinho fica aberto com o texto). */
  onSave(kind: CommentKind, body: string): Promise<boolean>
  onCancel(): void
}

/** Escrever um comentário: o tipo, o texto, Ctrl+Enter salva, Esc cancela. */
export function CommentComposer({ quote, initial, onSave, onCancel }: ComposerProps) {
  const [kind, setKind] = useState<CommentKind>(initial?.kind ?? 'general')
  const [body, setBody] = useState(initial?.body ?? '')
  const [saving, setSaving] = useState(false)
  const empty = body.trim() === ''
  const textRef = useRef<HTMLTextAreaElement>(null)

  // O cursor vai para o campo. Não dá para usar autoFocus: o quadrinho nasce invisível
  // (enquanto a posição é calculada), e o navegador não põe foco em algo invisível.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const field = textRef.current
      if (!field) return
      field.focus()
      field.setSelectionRange(field.value.length, field.value.length)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  async function save() {
    if (empty || saving) return
    setSaving(true)
    const saved = await onSave(kind, body)
    if (!saved) setSaving(false)
  }

  return (
    <form
      className={styles.popover}
      aria-label={initial ? 'Editar comentário' : 'Novo comentário'}
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onCancel()
        } else if (isSaveKey(event) && event.ctrlKey) {
          event.preventDefault()
          void save()
        }
      }}
    >
      <div className={styles.head}>
        <span className={styles.title}>{initial ? 'Editar comentário' : 'Comentário'}</span>
        <span className={styles.quote}>“{shortQuote(quote)}”</span>
      </div>

      <div role="radiogroup" aria-label="Tipo" className={styles.kinds}>
        {COMMENT_KINDS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={option === kind}
            className={styles.kind}
            style={{ '--kind-color': commentKindColor(option) } as React.CSSProperties}
            onClick={() => setKind(option)}
          >
            <span className={styles.dot} aria-hidden="true" />
            {COMMENT_KIND_LABELS[option]}
          </button>
        ))}
      </div>

      <textarea
        ref={textRef}
        className={styles.text}
        aria-label="Comentário"
        rows={3}
        value={body}
        placeholder="Escreva o comentário…"
        onChange={(event) => setBody(event.target.value)}
      />

      <div className={styles.foot}>
        <span className={styles.hint}>Ctrl+Enter salva</span>
        <div className={styles.buttons}>
          <button type="button" className={styles.secondary} onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" className={styles.primary} disabled={empty || saving}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
    </form>
  )
}

interface CardProps {
  comment: BookComment
  onEdit(): void
  onResolve(): void
  onTrash(): void
  onClose(): void
}

/**
 * Ver um comentário do texto: o tipo, o que foi escrito e as ações. Esc ou clicar fora fecha.
 * Um resolvido (aberto pelo "Ir ao trecho") mostra "Reabrir" no lugar de "Resolver".
 */
export function CommentCard({ comment, onEdit, onResolve, onTrash, onClose }: CardProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Mesmo motivo do quadrinho de escrever: espera ele aparecer para pôr o foco.
    const frame = requestAnimationFrame(() => ref.current?.focus())
    function onPointer(event: MouseEvent) {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) onClose()
    }
    // Em captura: fecha antes de o clique chegar no texto (que pode abrir outro comentário).
    document.addEventListener('mousedown', onPointer, true)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('mousedown', onPointer, true)
    }
  }, [onClose])

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Comentário"
      tabIndex={-1}
      className={styles.popover}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
        }
      }}
    >
      <div className={styles.cardHead}>
        <span className={styles.kindLabel} style={{ '--kind-color': commentKindColor(comment.kind) } as React.CSSProperties}>
          <span className={styles.dot} aria-hidden="true" />
          {COMMENT_KIND_LABELS[comment.kind]}
          <span className={styles.when}>
            · {comment.resolvedAt ? `resolvido ${formatSince(comment.resolvedAt)}` : formatSince(comment.createdAt)}
          </span>
        </span>
        <button type="button" className={styles.close} aria-label="Fechar o comentário" onClick={onClose}>
          <CloseIcon size={11} />
        </button>
      </div>
      <p className={styles.body}>{comment.body}</p>
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} onClick={onEdit}>
          Editar
        </button>
        <button type="button" className={styles.secondary} onClick={onTrash}>
          Excluir
        </button>
        <button type="button" className={styles.primary} onClick={onResolve}>
          {comment.resolvedAt ? 'Reabrir' : 'Resolver'}
        </button>
      </div>
    </div>
  )
}

// O trecho em uma linha curta: até 80 letras.
function shortQuote(quote: string): string {
  const text = quote.replace(/\s+/g, ' ').trim()
  return text.length <= 80 ? text : `${text.slice(0, 79).trimEnd()}…`
}
