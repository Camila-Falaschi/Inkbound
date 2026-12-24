import { useEffect, useRef, useState } from 'react'
import type { GrammarScope, GrammarStatus } from '../../../../shared/grammar'
import { SpellCheckIcon } from '../../components/icons'
import { formatNumber, plural } from '../../lib/format'
import { useOpenBook } from '../book/OpenBookProvider'
import { requestReviewAll, setGrammarAuto, useGrammarAuto } from './grammar-settings'
import { scopeWording } from './grammar-words'
import { GrammarWordsDialog } from './GrammarWordsDialog'
import type { GrammarSummary } from './useGrammar'
import styles from './GrammarControls.module.css'

// Os controles do corretor (G2):
// - GrammarMenu: o botão "Revisar" (na barra de formatação; no lado a lado, na barra de
//   cima) com um menu pequeno: "Revisar enquanto escrevo", "Revisar tudo" e (G3) "O que
//   não é erro…", a janela com o dicionário do livro, os ignorados e as regras desligadas;
// - GrammarCount: "3 sugestões" perto da contagem de palavras; clicar leva ao próximo erro.

/** No manuscrito: a lista do que não é erro é a do livro aberto. */
export function GrammarMenu({ className }: { className?: string }) {
  const { folderName } = useOpenBook()
  return <GrammarScopeMenu scope={folderName} className={className} />
}

/** O botão e o menu; scope null = o Stories Board e o Commonplace (ajuste 25). */
export function GrammarScopeMenu({
  scope,
  side,
  className
}: {
  scope: GrammarScope
  /** 'left': o menu abre para a direita (o botão fica no começo da linha). */
  side?: 'left'
  className?: string
}) {
  const auto = useGrammarAuto()
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<GrammarStatus | null>(null)
  const [listing, setListing] = useState(false)
  const wording = scopeWording(scope)
  const box = useRef<HTMLDivElement>(null)

  // Ao abrir, lê o estado do corretor (para avisar se não estiver instalado).
  useEffect(() => {
    if (!open) return
    let current = true
    window.inkbound.grammarStatus().then(
      (next) => current && setStatus(next),
      () => {}
    )
    function onPointer(event: MouseEvent) {
      if (event.target instanceof Node && !box.current?.contains(event.target)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation() // o Esc é do menu: não fecha o formulário em volta
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointer, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      current = false
      document.removeEventListener('mousedown', onPointer, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return (
    <div ref={box} className={styles.menuBox}>
      <button
        type="button"
        className={className}
        aria-label="Revisar (corretor gramatical)"
        title="Revisar (corretor gramatical)"
        aria-haspopup="menu"
        aria-expanded={open}
        // Não tira o foco do texto (a seleção continua onde estava).
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen(!open)}
      >
        <SpellCheckIcon />
      </button>
      {open && (
        <div role="menu" aria-label="Revisar" className={styles.menu} data-side={side}>
          <label className={styles.option}>
            <input
              type="checkbox"
              role="menuitemcheckbox"
              aria-checked={auto}
              checked={auto}
              onChange={(event) => setGrammarAuto(event.target.checked)}
            />
            Revisar enquanto escrevo
          </label>
          <button
            type="button"
            role="menuitem"
            className={styles.action}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setOpen(false)
              requestReviewAll()
            }}
          >
            Revisar tudo
            <span className={styles.actionHint}>{wording.reviewHint}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className={styles.action}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setOpen(false)
              setListing(true)
            }}
          >
            O que não é erro…
            <span className={styles.actionHint}>{wording.listHint}</span>
          </button>
          {status?.state === 'not-installed' && (
            <p className={styles.note}>O corretor não está instalado: o Java e a LanguageTool vão em {status.dir}.</p>
          )}
          {status?.state === 'failed' && <p className={styles.note}>O corretor não ligou: {status.message}</p>}
          {status?.state === 'starting' && <p className={styles.note}>Ligando o corretor…</p>}
        </div>
      )}
      {listing && <GrammarWordsDialog scope={scope} onClose={() => setListing(false)} />}
    </div>
  )
}

export function GrammarCount({ summary, onNext }: { summary: GrammarSummary; onNext(): void }) {
  switch (summary.state) {
    case 'off':
      return null
    case 'checking':
      return <span className={styles.count}>Revisando…</span>
    case 'problem':
      return (
        <span className={styles.count} data-tone="problem" title={summary.message}>
          Corretor sem resposta
        </span>
      )
    case 'done':
      if (summary.count === 0) return <span className={styles.count}>Sem sugestões</span>
      return (
        <button type="button" className={styles.countButton} title="Ir à próxima sugestão" onClick={onNext}>
          {formatNumber(summary.count)} {plural(summary.count, 'sugestão', 'sugestões')}
        </button>
      )
  }
}
