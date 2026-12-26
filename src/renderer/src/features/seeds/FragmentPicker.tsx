import { withoutSeparators } from '../../../../shared/separator-text'
import { useState } from 'react'
import type { Fragment, SeedFragment } from '../../../../shared/library-data'
import { CloseIcon } from '../../components/icons'
import { isSaveKey } from '../../lib/keyboard'
import { matchesSearch } from '../../lib/search'
import { fragmentLine } from '../commonplace/fragmentLine'
import { KIND_LABELS } from '../commonplace/kinds'
import styles from './FragmentPicker.module.css'

// Fragmentos de uma seed, no formulário: os anexados (cada um com × para desanexar) e
// o campo "Anexar um fragmento…", que busca no Commonplace sem diferenciar maiúsculas
// nem acentos. Clicar num resultado (ou Enter) anexa o primeiro da lista. As mudanças
// só valem quando a seed é salva (o formulário guarda a lista).

const MAX_RESULTS = 6

interface FragmentPickerProps {
  attached: SeedFragment[]
  onChange(attached: SeedFragment[]): void
  /** Outro estilo para o rótulo "Fragmentos". */
  labelClassName?: string
}

export function FragmentPicker({ attached, onChange, labelClassName }: FragmentPickerProps) {
  const [query, setQuery] = useState('')
  // Os fragmentos do Commonplace, lidos na primeira vez que o campo de busca recebe o foco.
  const [all, setAll] = useState<Fragment[] | null>(null)

  function loadOnce() {
    if (all) return
    void window.inkbound
      .listFragments()
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => setAll(result.status === 'ok' ? result.fragments : []))
  }

  const attachedIds = new Set(attached.map((fragment) => fragment.id))
  const results = (all ?? [])
    .filter((fragment) => !attachedIds.has(fragment.id) && matchesSearch(fragmentLine(fragment), query))
    .slice(0, MAX_RESULTS)

  function attach(fragment: Fragment) {
    const { id, kind, text, source, meaning } = fragment
    onChange([...attached, { id, kind, text, source, meaning }])
    setQuery('')
  }

  function onSearchKey(event: React.KeyboardEvent) {
    // Esc com algo escrito só limpa a busca (sem cancelar o formulário inteiro).
    if (event.key === 'Escape' && query !== '') {
      event.preventDefault()
      event.stopPropagation()
      setQuery('')
      return
    }
    // Ctrl+Enter é do formulário: salva a quest.
    if (!isSaveKey(event) || event.ctrlKey) return
    event.preventDefault()
    const first = results[0]
    if (query.trim() !== '' && first) attach(first)
  }

  return (
    <div className={styles.picker}>
      <span className={labelClassName ?? styles.label}>Fragmentos</span>
      {attached.length > 0 && (
        <ul className={styles.attached}>
          {attached.map((fragment) => (
            <li key={fragment.id} className={styles.item}>
              <span className={styles.text}>{withoutSeparators(fragmentLine(fragment))}</span>
              <button
                type="button"
                className={styles.remove}
                aria-label={`Desanexar “${fragment.text}”`}
                onClick={() => onChange(attached.filter((item) => item.id !== fragment.id))}
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.search}>
        <input
          className={styles.input}
          value={query}
          placeholder="Busque no Commonplace para anexar…"
          aria-label="Anexar um fragmento"
          onFocus={loadOnce}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onSearchKey}
        />
        {query.trim() !== '' && all && (
          <ul className={styles.results} aria-label="Fragmentos encontrados">
            {results.length === 0 && <li className={styles.none}>Nenhum fragmento com “{query.trim()}”.</li>}
            {results.map((fragment) => (
              <li key={fragment.id}>
                <button type="button" className={styles.result} onClick={() => attach(fragment)}>
                  <span className={styles.kind}>{KIND_LABELS[fragment.kind]}</span>
                  <span className={styles.resultText}>{withoutSeparators(fragmentLine(fragment))}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
