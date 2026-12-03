import { useEffect, useId, useRef, useState } from 'react'
import type { GrammarException } from '../../../../shared/grammar'
import { Button } from '../../components/Button'
import { useToast } from '../../components/Toast'
import { LANGUAGE_NAMES } from '../../lib/format'
import { loadGrammarWords, removeGrammarException, useGrammarWords } from './grammar-words'
import dialog from '../../components/ConfirmDialog.module.css'
import styles from './GrammarWordsDialog.module.css'

// "O que não é erro neste livro" (G3), aberto pelo menu do botão Revisar: o dicionário do
// livro, os ignorados e as regras desligadas, cada um com "Tirar" (o erro volta a aparecer
// na hora). Usa o <dialog> nativo, como a caixa de confirmação: Esc fecha.

export function GrammarWordsDialog({ folderName, onClose }: { folderName: string; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const words = useGrammarWords(folderName)
  const showToast = useToast()
  const [removing, setRemoving] = useState<string | null>(null)

  useEffect(() => {
    ref.current?.showModal()
    void loadGrammarWords(folderName)
  }, [folderName])

  async function remove(item: GrammarException) {
    setRemoving(item.id)
    const problem = await removeGrammarException(folderName, item.id)
    setRemoving(null)
    if (problem) showToast(`Não foi possível tirar. ${problem}`, { tone: 'error' })
  }

  const exceptions = words?.exceptions ?? []
  const groups = [
    {
      title: 'Dicionário do livro',
      empty: 'Nenhuma palavra. Numa palavra marcada, "Adicionar ao dicionário".',
      items: exceptions.filter((item) => item.kind === 'word')
    },
    {
      title: 'Ignorados',
      empty: 'Nenhum. Num erro marcado, "Ignorar" (vale só naquele lugar).',
      items: exceptions.filter((item) => item.kind === 'ignore')
    },
    {
      title: 'Regras desligadas',
      empty: 'Nenhuma. Num erro de gramática, "Desligar esta regra".',
      items: exceptions.filter((item) => item.kind === 'rule')
    }
  ]

  return (
    <dialog
      ref={ref}
      className={`${dialog.dialog} ${styles.dialog}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <h2 id={titleId} className={dialog.title}>
        O que não é erro neste livro
      </h2>
      <p className={dialog.body}>
        Os nomes dos personagens (e apelidos) e dos lugares nunca são marcados. Tirar daqui faz o erro voltar a
        aparecer.
      </p>

      <div className={styles.groups}>
        {groups.map((group) => (
          <section key={group.title} className={styles.group} aria-label={group.title}>
            <h3 className={styles.groupTitle}>
              {group.title}
              {group.items.length > 0 && <span className={styles.count}>{group.items.length}</span>}
            </h3>
            {words === null ? (
              <p className={styles.empty}>Lendo…</p>
            ) : group.items.length === 0 ? (
              <p className={styles.empty}>{group.empty}</p>
            ) : (
              <ul className={styles.list}>
                {group.items.map((item) => (
                  <li key={item.id} className={styles.item}>
                    <span className={styles.what}>
                      <ExceptionText item={item} />
                      <span className={styles.language}>{LANGUAGE_NAMES[item.language]}</span>
                    </span>
                    <button
                      type="button"
                      className={styles.remove}
                      disabled={removing === item.id}
                      onClick={() => void remove(item)}
                    >
                      Tirar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <div className={dialog.actions}>
        {/* O foco começa aqui (não num "Tirar"): um Enter distraído só fecha. */}
        <Button variant="secondary" onClick={onClose} autoFocus>
          Fechar
        </Button>
      </div>
    </dialog>
  )
}

/** Como cada um aparece na lista. */
function ExceptionText({ item }: { item: GrammarException }) {
  if (item.kind === 'word') return <span className={styles.word}>{item.value}</span>
  if (item.kind === 'rule') {
    return (
      <span className={styles.rule} title={item.value}>
        {item.label || item.value}
      </span>
    )
  }
  // O lugar ignorado: o trecho em destaque, com o pedacinho em volta.
  return (
    <span className={styles.place}>
      {item.before && '…'}
      {item.before}
      <mark className={styles.mark}>{item.value}</mark>
      {item.after}
      {item.after && '…'}
    </span>
  )
}
