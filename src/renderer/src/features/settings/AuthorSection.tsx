import { useEffect, useRef, useState } from 'react'
import { useToast } from '../../components/Toast'
import styles from './Settings.module.css'

// "Nome do autor" na tela Configurações (ajuste 5, 2026-12-17): um nome só para todos os
// livros. Aparece na página de cada livro ("de …") e nas cópias para ler (PDF e Markdown,
// também as do backup). Vazio, não aparece em lugar nenhum.
// Salva sozinho quando ela sai do campo (ou aperta Enter), como o resto das Configurações.

/** O tamanho máximo do nome (o mesmo do processo principal, em settings.ts). */
const MAX_LENGTH = 200

export function AuthorSection() {
  const showToast = useToast()
  const [name, setName] = useState<string | null>(null) // null: ainda carregando
  const saved = useRef('') // o nome como está gravado
  const latest = useRef('') // o que está no campo agora (para salvar ao sair da tela)

  useEffect(() => {
    void window.inkbound
      .getAuthorName()
      .then((value) => {
        saved.current = value
        latest.current = value
        setName(value)
      })
      .catch(() => setName(''))
  }, [])

  // Saiu da tela com o nome mudado e sem sair do campo antes (ex.: Alt+←): salva mesmo assim.
  useEffect(() => {
    return () => {
      if (latest.current.trim() !== saved.current) void window.inkbound.setAuthorName(latest.current)
    }
  }, [])

  async function save() {
    if (name === null || name.trim() === saved.current) return
    try {
      const stored = await window.inkbound.setAuthorName(name)
      saved.current = stored
      latest.current = stored
      setName(stored)
      showToast(stored ? 'Nome do autor salvo.' : 'Nome do autor apagado.')
    } catch (error) {
      showToast(`Não foi possível guardar o nome. ${String(error)}`, { tone: 'error' })
    }
  }

  return (
    <section aria-labelledby="nome-do-autor" className={styles.section}>
      <h2 id="nome-do-autor" className={styles.title}>
        Nome do autor
      </h2>
      <div className={styles.row}>
        <label htmlFor="settings-author" className={styles.label}>
          Nome
        </label>
        <input
          id="settings-author"
          className={styles.textInput}
          placeholder="Seu nome ou pseudônimo"
          maxLength={MAX_LENGTH}
          value={name ?? ''}
          disabled={name === null}
          onChange={(event) => {
            latest.current = event.target.value
            setName(event.target.value)
          }}
          onBlur={() => void save()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
        />
      </div>
      <p className={styles.hint}>
        Um nome só para todos os livros. Aparece na página de cada livro e nas cópias para ler (PDF e
        texto).
      </p>
    </section>
  )
}
