import { useEffect, useRef } from 'react'
import type { GrammarIssue, GrammarScope } from '../../../../shared/grammar'
import { CloseIcon } from '../../components/icons'
import popover from '../comments/CommentPopover.module.css'
import { scopeWording } from './grammar-words'
import styles from './GrammarCard.module.css'

// O quadrinho de um erro (G2; design: Bilingual.dc.html, "Grammar suggestion"):
// ORTOGRAFIA ou GRAMÁTICA e o idioma; o trecho riscado → a primeira sugestão; a
// explicação; as outras sugestões; "Aceitar" troca pelo que está em destaque.
// Clicar numa das outras sugestões troca por ela. Esc ou clicar fora fecha.
// O que não é erro (G3): "Ignorar" (só aqui), "Adicionar ao dicionário" (na ortografia) e
// "Desligar esta regra" (na gramática), os dois últimos valendo no livro todo (ou em todas
// as quests e fragmentos: scope null).

interface GrammarCardProps {
  issue: GrammarIssue
  /** O trecho como está no texto. */
  original: string
  languageName: string
  width: number
  scope: GrammarScope
  onAccept(replacement: string): void
  onIgnore(): void
  onAddWord(): void
  onDisableRule(): void
  onClose(): void
}

export function GrammarCard({
  issue,
  original,
  languageName,
  width,
  scope,
  onAccept,
  onIgnore,
  onAddWord,
  onDisableRule,
  onClose
}: GrammarCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const wording = scopeWording(scope)
  const [best, ...others] = issue.replacements

  useEffect(() => {
    // Espera o quadrinho aparecer para pôr o foco; clicar fora fecha.
    const frame = requestAnimationFrame(() => ref.current?.focus())
    function onPointer(event: MouseEvent) {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) onClose()
    }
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
      aria-label={issue.kind === 'spelling' ? 'Ortografia' : 'Gramática'}
      tabIndex={-1}
      className={popover.popover}
      style={{ width }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          onClose()
        }
      }}
    >
      <div className={popover.cardHead}>
        <span className={styles.head}>
          <span className={popover.title} data-kind={issue.kind}>
            {issue.kind === 'spelling' ? 'Ortografia' : 'Gramática'}
          </span>
          <span className={styles.language}>{languageName}</span>
        </span>
        <button type="button" className={popover.close} aria-label="Fechar" onClick={onClose}>
          <CloseIcon size={11} />
        </button>
      </div>

      {best !== undefined && (
        <div className={styles.change}>
          <span className={styles.wrong}>{original}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="vira">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
          <span className={styles.right}>{best || '(apagar)'}</span>
        </div>
      )}

      <p className={styles.message}>{issue.message}</p>

      {others.length > 0 && (
        <div className={styles.others}>
          <span className={styles.othersLabel}>Ou</span>
          {others.map((replacement) => (
            <button key={replacement} type="button" className={styles.other} onClick={() => onAccept(replacement)}>
              {replacement || '(apagar)'}
            </button>
          ))}
        </div>
      )}

      <div className={styles.actions}>
        {best !== undefined && (
          <button type="button" className={popover.primary} onClick={() => onAccept(best)}>
            Aceitar
          </button>
        )}
        <button type="button" className={popover.secondary} onClick={onIgnore} title="Só neste lugar">
          Ignorar
        </button>
        {issue.kind === 'spelling' ? (
          <button type="button" className={popover.secondary} onClick={onAddWord} title={wording.wordHint}>
            Adicionar ao dicionário
          </button>
        ) : (
          <button type="button" className={styles.quiet} onClick={onDisableRule} title={wording.ruleHint}>
            Desligar esta regra
          </button>
        )}
      </div>
    </div>
  )
}
