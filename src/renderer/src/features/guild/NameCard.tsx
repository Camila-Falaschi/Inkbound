import { useState } from 'react'
import { splitNames, type GuildFlags, type GuildName, type GuildNameInput } from '../../../../shared/guild'
import { Button } from '../../components/Button'
import { ShuffleIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { useLibrary } from '../library/LibraryProvider'
import crest from './art/crest.svg?raw'
import { flagOf } from './flags'
import { GuildDialog } from './GuildDialog'
import { GuildFlag } from './GuildFlag'
import { emptyOrigin, NameFields, type NameDraft } from './NameFields'
import styles from './NameCard.module.css'

// A carteirinha de um nome (ajuste 43): o registro, as origens com o significado e o link de
// cada uma, a observação e os livros onde ele já aparece. "Editar" troca a carteirinha pelo
// formulário; "Criar personagem…" mostra os livros, e escolher um abre a ficha nova.

interface NameCardProps {
  name: GuildName
  flags: GuildFlags
  /** Veio de "Sortear um nome": mostra "Sortear outro". */
  drawn: boolean
  onDrawAnother(): void
  onSave(input: GuildNameInput): Promise<boolean>
  onTrash(): void
  onCreateCharacter(folderName: string): void
  onOpenCharacter(folderName: string, characterId: string): void
  onClose(): void
}

export function NameCard(props: NameCardProps) {
  const { name, flags, drawn, onDrawAnother, onSave, onTrash, onCreateCharacter, onOpenCharacter, onClose } = props
  const showToast = useToast()
  const { state: library } = useLibrary()
  const [mode, setMode] = useState<'card' | 'edit' | 'books'>('card')
  const books = library.status === 'ok' ? library.entries.filter((entry) => entry.status === 'ok') : []

  async function openLink(link: string) {
    const opened = await window.inkbound.openLink(link).catch(() => false)
    if (!opened) showToast('Não foi possível abrir o link no navegador.', { tone: 'error' })
  }

  if (mode === 'edit') {
    return <NameEditor name={name} onSave={onSave} onBack={() => setMode('card')} onClose={onClose} />
  }

  return (
    <GuildDialog label={`Registro de ${name.name}`} look="card" onClose={onClose}>
      <article className={styles.card}>
        {(['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const).map((corner) => (
          <span key={corner} aria-hidden="true" className={styles.corner} data-corner={corner} />
        ))}
        <div className={styles.crest} aria-hidden="true" dangerouslySetInnerHTML={{ __html: crest }} />

        <p className={styles.number}>Guild · registro nº {String(name.number).padStart(3, '0')}</p>
        <h2 className={styles.name}>{name.name}</h2>
        {name.variations.length > 0 && <p className={styles.variations}>também {name.variations.join(', ')}</p>}

        {name.origins.map((item, index) => (
          <div key={index} className={styles.origin}>
            <GuildFlag code={flagOf(item.origin, flags)} width={60} />
            <div className={styles.originText}>
              <h3 className={styles.originName}>{item.origin || 'Sem origem'}</h3>
              {item.meaning && <p className={styles.meaning}>{item.meaning}</p>}
              {item.link && (
                <a
                  href={item.link}
                  className={styles.link}
                  title={item.link}
                  onClick={(event) => {
                    event.preventDefault()
                    void openLink(item.link)
                  }}
                >
                  Ver no dicionário de nomes ↗
                </a>
              )}
            </div>
          </div>
        ))}
        {name.origins.length === 0 && name.note === '' && (
          <p className={styles.blank}>Ainda sem origem e sem significado.</p>
        )}
        {name.note && <p className={styles.note}>{name.note}</p>}

        {name.uses.length > 0 && (
          <div className={styles.uses}>
            <span>Já usado em</span>
            {name.uses.map((use) => (
              <button
                key={`${use.folderName}:${use.characterId}`}
                type="button"
                className={styles.use}
                title={`Abrir a ficha de ${use.characterName}`}
                onClick={() => onOpenCharacter(use.folderName, use.characterId)}
              >
                {use.bookTitle} · {use.characterName}
              </button>
            ))}
          </div>
        )}

        {mode === 'books' ? (
          <div className={styles.books}>
            <p className={styles.booksTitle}>
              {books.length > 0 ? `Em qual livro entra ${name.name}?` : 'Ainda não há nenhum livro na estante.'}
            </p>
            <div className={styles.bookList}>
              {books.map((entry) => (
                <button
                  key={entry.folderName}
                  type="button"
                  className={styles.book}
                  onClick={() => onCreateCharacter(entry.folderName)}
                >
                  {entry.status === 'ok' && entry.book.title}
                </button>
              ))}
            </div>
            <Button variant="secondary" onClick={() => setMode('card')}>
              Voltar
            </Button>
          </div>
        ) : (
          <div className={styles.actions}>
            <Button onClick={() => setMode('books')}>Criar personagem…</Button>
            <Button variant="secondary" onClick={() => setMode('edit')}>
              Editar
            </Button>
            <Button variant="secondary" onClick={onTrash}>
              Excluir
            </Button>
            {drawn && (
              <button type="button" className={styles.another} onClick={onDrawAnother}>
                <ShuffleIcon />
                Sortear outro
              </button>
            )}
          </div>
        )}
      </article>
    </GuildDialog>
  )
}

interface NameEditorProps {
  name: GuildName
  onSave(input: GuildNameInput): Promise<boolean>
  onBack(): void
  onClose(): void
}

function NameEditor({ name, onSave, onBack, onClose }: NameEditorProps) {
  const [text, setText] = useState([name.name, ...name.variations].join(' / '))
  const [draft, setDraft] = useState<NameDraft>({
    origins: name.origins.length > 0 ? name.origins : [emptyOrigin()],
    note: name.note
  })
  const [saving, setSaving] = useState(false)
  const [first, ...variations] = splitNames(text)

  async function save() {
    if (saving || !first) return
    setSaving(true)
    const saved = await onSave({ name: first, variations, ...draft })
    setSaving(false)
    if (saved) onBack()
  }

  return (
    <GuildDialog label={`Editar ${name.name}`} closeOutside={false} onClose={onClose}>
      <div
        className={styles.editor}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || !event.ctrlKey) return
          event.preventDefault()
          void save()
        }}
      >
        <label className={styles.nameField}>
          Nome e variações, separados por /
          <input data-first value={text} maxLength={400} onChange={(event) => setText(event.target.value)} />
        </label>
        <NameFields draft={draft} onChange={setDraft} />
        <div className={styles.actions} data-end>
          <Button variant="secondary" onClick={onBack}>
            Cancelar
          </Button>
          <Button onClick={() => void save()} disabled={saving || !first}>
            {saving ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </div>
    </GuildDialog>
  )
}
