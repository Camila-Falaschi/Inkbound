import { SeparatedText } from '../../components/SeparatedText'
import { useId } from 'react'
import type { Seed } from '../../../../shared/library-data'
import { SILVER } from '../../components/BookCover'
import { WAX_SEAL_PATH } from '../../components/waxSeal'
import { formatNumber, plural } from '../../lib/format'
import { questDateLabel, questLongDate, seedName, SIZE_LABELS } from './labels'
import { fastenerFor, SEALS, type Fastener } from './notice'
import styles from './SeedPaper.module.css'

// Um aviso pregado no quadro de veludo (V5, design: QuestBoard.dc.html): papel creme,
// um pouco torto, preso por um alfinete (dourado ou prateado), uma fita ou um clipe;
// o selo de cera na cor do tamanho; a etiqueta com a data ("12 dez."); a
// ideia (com título, o título em negrito e a ideia embaixo, menor) e o tamanho.
// A inclinação e o prendedor vêm do id: cada aviso fica sempre igual.
//
// O aviso é um botão: clicar (ou Enter) abre a quest numa tela só dela (desde o ajuste 3,
// em 2026-12-16; antes era um botão de escolha, e o caderno ao lado mostrava a quest).
// Só um aviso por página entra no Tab (o da vez, ou o primeiro da página); as setas andam
// entre os avisos (quem cuida das setas é o quadro, em SeedsScreen). O aviso da vez brilha
// em dourado.

interface SeedPaperProps {
  seed: Seed
  /** O aviso da vez: brilha em dourado. */
  current: boolean
  /** Entra no Tab (o da vez, ou o primeiro da página quando o da vez está em outra). */
  tabbable: boolean
  onOpen(): void
  onFocus(): void
  onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>): void
}

export function SeedPaper({ seed, current, tabbable, onOpen, onFocus, onKeyDown }: SeedPaperProps) {
  const fastener = fastenerFor(seed.id)
  const seal = seed.size ? SEALS[seed.size] : null
  // Cores que o CSS usa: a inclinação e a cor do nome do tamanho.
  const look = {
    '--tilt': `${tiltFor(seed.id)}deg`,
    '--size-ink': seal ? seal.ink : 'var(--notice-ink-soft)'
  } as React.CSSProperties

  return (
    <button
      type="button"
      aria-label={`Quest de ${questLongDate(seed.createdAt)}: ${seedName(seed)}`}
      tabIndex={tabbable ? 0 : -1}
      className={current ? `${styles.notice} ${styles.current}` : styles.notice}
      style={look}
      data-seed-id={seed.id}
      onClick={onOpen}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
    >
      <FastenerMark kind={fastener} current={current} />
      {seal && (
        <svg
          className={fastener === 'tape' ? `${styles.seal} ${styles.sealBottom}` : styles.seal}
          viewBox="0 0 80 80"
          aria-hidden="true"
        >
          <path d={WAX_SEAL_PATH} fill={seal.seal} />
          <circle cx="40" cy="40" r="22" className={styles.sealRing} />
        </svg>
      )}

      <span className={styles.top}>
        <span className={styles.number}>{questDateLabel(seed.createdAt)}</span>
      </span>
      {seed.title && <span className={styles.title}>{seed.title}</span>}
      <span className={seed.title ? styles.premiseSmall : styles.premise}>
        <SeparatedText text={seed.premise} />
      </span>
      <span className={styles.bottom}>
        <span className={styles.size}>{seed.size ? SIZE_LABELS[seed.size].toUpperCase() : ''}</span>
        {seed.fragments.length > 0 && (
          <span className={styles.chip}>
            {seed.fragments.length} {plural(seed.fragments.length, 'fragmento', 'fragmentos')}
          </span>
        )}
        {/* Uma quest antiga com um conto começado (desde o AJ20, pegar a quest cria o livro). */}
        {seed.story && seed.story.wordCount > 0 && (
          <span className={styles.storySign}>
            {formatNumber(seed.story.wordCount)} {plural(seed.story.wordCount, 'palavra', 'palavras')}
          </span>
        )}
      </span>
    </button>
  )
}

/** O que prende o aviso: no da vez, o alfinete fica dourado e brilha. */
function FastenerMark({ kind, current }: { kind: Fastener; current: boolean }) {
  // O degradê do clipe e do alfinete precisa de um id único na página.
  const gradientId = `fastener-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  if (kind === 'tape') return <span className={styles.tape} aria-hidden="true" />

  if (kind === 'clip') {
    return (
      <svg className={styles.clip} viewBox="0 0 22 56" aria-hidden="true">
        <defs>
          {/* O clipe é de prata, com o mesmo degradê da moldura dos livros arquivados. */}
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            {SILVER.stops.map((stop, index) => (
              <stop key={stop} offset={SILVER.offsets[index]} stopColor={stop} />
            ))}
          </linearGradient>
        </defs>
        <path
          d="M7 44 V12 a5 5 0 0 1 10 0 V46 a8 8 0 0 1 -16 0 V18"
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    )
  }

  // Alfinete: prateado ou dourado (o do aviso da vez é sempre dourado).
  const gold = kind === 'gold-pin' || current
  return (
    <svg className={current ? `${styles.pin} ${styles.pinGlow}` : styles.pin} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <radialGradient id={gradientId} cx="0.35" cy="0.35" r="0.7">
          <stop offset="0" stopColor={gold ? '#FFF4CF' : '#FFFFFF'} />
          <stop offset={gold ? 0.45 : 0.5} stopColor={gold ? '#E2BC6A' : '#C5D0DD'} />
          <stop offset="1" stopColor={gold ? '#8C6626' : '#6E7B8D'} />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="13" fill={`url(#${gradientId})`} />
      <circle cx="15" cy="15" r="3.4" fill={gold ? '#FFF8E0' : '#FFFFFF'} />
    </svg>
  )
}

/**
 * Inclinação do papel, de -1,6° a 1,6° (em passos de 0,2°), calculada a partir do id.
 * Assim cada seed tem sempre a mesma inclinação: o quadro não "mexe" a cada vez que abre.
 */
export function tiltFor(id: string): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 9973
  return ((hash % 17) - 8) / 5
}
