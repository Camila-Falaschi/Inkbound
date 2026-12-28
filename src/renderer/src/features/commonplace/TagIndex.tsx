import { useState } from 'react'
import { TAG_NAME_MAX, type Fragment, type Tag } from '../../../../shared/library-data'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { MoreIcon } from '../../components/icons'
import { Menu } from '../../components/Menu'
import { SleepingCat } from './CommonplaceArt'
import { UNTAGGED, type TagFilter } from './filters'
import styles from './TagIndex.module.css'

// A coluna da esquerda do Commonplace (ajuste 42): a busca, as tags com quantos fragmentos cada
// uma tem e, embaixo, o gato. O botão direito numa tag (ou o "…" dela) abre o menu:
// Renomear, Juntar com outra e Excluir.

interface TagIndexProps {
  tags: Tag[]
  fragments: Fragment[]
  active: TagFilter
  query: string
  onQuery(query: string): void
  onChoose(tag: TagFilter): void
  /** Devolve se deu certo. Se não deu, o campo continua aberto. */
  onRename(tag: Tag, name: string): Promise<boolean>
  onMerge(tag: Tag, into: Tag): Promise<boolean>
  onTrash(tag: Tag): void
}

export function TagIndex(props: TagIndexProps) {
  const { tags, fragments, active, query, onQuery, onChoose, onRename, onMerge, onTrash } = props
  const [menu, setMenu] = useState<{ tag: Tag; at: { x: number; y: number } } | null>(null)
  const [renaming, setRenaming] = useState<number | null>(null)
  const [merging, setMerging] = useState<{ tag: Tag; into: Tag } | null>(null)
  const [busy, setBusy] = useState(false)

  const count = (id: number) => fragments.filter((fragment) => fragment.tagIds.includes(id)).length
  const untagged = fragments.filter((fragment) => fragment.tagIds.length === 0).length
  // Com uma busca, ela vale para todas as tags: nenhuma aparece escolhida.
  const isActive = (filter: TagFilter) => query.trim() === '' && active === filter

  async function merge() {
    if (!merging) return
    setBusy(true)
    const done = await onMerge(merging.tag, merging.into)
    setBusy(false)
    if (done) setMerging(null)
  }

  return (
    <div className={styles.index}>
      <input
        type="search"
        className={styles.search}
        value={query}
        placeholder="Procurar"
        aria-label="Procurar no Commonplace"
        onChange={(event) => onQuery(event.target.value)}
      />
      <nav aria-label="Tags">
        <ul className={styles.list}>
          <li className={styles.item}>
            <IndexButton label="Tudo" count={fragments.length} active={isActive(null)} onClick={() => onChoose(null)} />
          </li>
          {tags.map((tag) => (
            <li key={tag.id} className={styles.item}>
              {renaming === tag.id ? (
                <RenameField tag={tag} onRename={(name) => onRename(tag, name)} onClose={() => setRenaming(null)} />
              ) : (
                <>
                  <IndexButton
                    label={tag.name}
                    count={count(tag.id)}
                    active={isActive(tag.id)}
                    onClick={() => onChoose(tag.id)}
                    onContextMenu={(event) => {
                      event.preventDefault()
                      // Pelo teclado (tecla de menu), o evento vem sem a posição do mouse.
                      const box = event.currentTarget.getBoundingClientRect()
                      const mouse = event.clientX > 0 || event.clientY > 0
                      setMenu({ tag, at: mouse ? { x: event.clientX, y: event.clientY } : { x: box.left, y: box.bottom } })
                    }}
                  />
                  <button
                    type="button"
                    className={styles.more}
                    aria-label={`Ações da tag ${tag.name}`}
                    aria-haspopup="menu"
                    title="Renomear, juntar ou excluir"
                    onClick={(event) => {
                      const box = event.currentTarget.getBoundingClientRect()
                      setMenu({ tag, at: { x: box.left, y: box.bottom + 4 } })
                    }}
                  >
                    <MoreIcon />
                  </button>
                </>
              )}
            </li>
          ))}
          {/* O que falta organizar. */}
          {(untagged > 0 || active === UNTAGGED) && (
            <li className={styles.item}>
              <IndexButton label="Sem tag" count={untagged} active={isActive(UNTAGGED)} onClick={() => onChoose(UNTAGGED)} />
            </li>
          )}
        </ul>
      </nav>
      <div className={styles.art}>
        <SleepingCat />
      </div>

      {menu && (
        <Menu
          label={`Ações da tag ${menu.tag.name}`}
          at={menu.at}
          onClose={() => setMenu(null)}
          items={[
            { label: 'Renomear', onSelect: () => setRenaming(menu.tag.id) },
            ...(tags.length > 1
              ? [
                  {
                    group: 'Juntar com',
                    items: tags
                      .filter((tag) => tag.id !== menu.tag.id)
                      .map((tag) => ({ label: tag.name, onSelect: () => setMerging({ tag: menu.tag, into: tag }) }))
                  }
                ]
              : []),
            'separator' as const,
            { label: 'Excluir a tag', danger: true, onSelect: () => onTrash(menu.tag) }
          ]}
        />
      )}
      <ConfirmDialog
        open={merging !== null}
        title={merging ? `Juntar “${merging.tag.name}” com “${merging.into.name}”?` : ''}
        secondaryLabel="Cancelar"
        onSecondary={() => setMerging(null)}
        confirmLabel="Juntar"
        busyLabel="Juntando…"
        busy={busy}
        confirmVariant="primary"
        onConfirm={() => void merge()}
        onClose={() => setMerging(null)}
      >
        {merging && (
          <p>
            Tudo o que está em “{merging.tag.name}” passa para “{merging.into.name}”, e “{merging.tag.name}” sai da lista.
            Nenhum fragmento é excluído, mas não dá para desfazer.
          </p>
        )}
      </ConfirmDialog>
    </div>
  )
}

interface IndexButtonProps {
  label: string
  count: number
  active: boolean
  onClick(): void
  onContextMenu?(event: React.MouseEvent<HTMLButtonElement>): void
}

function IndexButton({ label, count, active, onClick, onContextMenu }: IndexButtonProps) {
  return (
    <button type="button" className={styles.tag} aria-pressed={active} onClick={onClick} onContextMenu={onContextMenu}>
      <span className={styles.name}>{label}</span>
      <span className={styles.count}>{count}</span>
    </button>
  )
}

/** O nome da tag, no lugar dela na lista. Enter (ou sair do campo) salva; Esc desiste. */
function RenameField({ tag, onRename, onClose }: { tag: Tag; onRename(name: string): Promise<boolean>; onClose(): void }) {
  const [name, setName] = useState(tag.name)
  const [saving, setSaving] = useState(false)

  async function save() {
    if (saving) return
    if (name.trim() === '' || name.trim() === tag.name) return onClose()
    setSaving(true)
    const done = await onRename(name)
    setSaving(false)
    if (done) onClose()
  }

  return (
    <input
      autoFocus
      className={styles.rename}
      value={name}
      maxLength={TAG_NAME_MAX}
      aria-label={`Novo nome da tag ${tag.name}`}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setName(event.target.value)}
      onBlur={() => void save()}
      onKeyDown={(event) => {
        if (event.key === 'Enter') void save()
        else if (event.key === 'Escape') onClose()
      }}
    />
  )
}
