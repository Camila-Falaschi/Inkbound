import { useCallback, useEffect, useRef, useState } from 'react'
import { COMMENT_KINDS, type BookCommentEntry, type CommentKind } from '../../../../shared/comments'
import type { StructureNode } from '../../../../shared/manuscript'
import type { BookReference } from '../../../../shared/references'
import { CloseIcon, SearchIcon } from '../../components/icons'
import { formatSince } from '../../lib/format'
import { itemLabel } from '../../lib/structure'
import { useNavigation } from '../../navigation/NavigationProvider'
import type { BookRoute } from '../../navigation/routes'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { LanguageTabs } from '../manuscript/LanguageTabs'
import { afterPendingSaves } from '../manuscript/open-text'
import { useStructure } from '../manuscript/StructureProvider'
import { filterReferences, groupReferences } from '../references/list'
import { ReferenceGroups, ReferencePanel } from '../references/ReferenceList'
import { findTarget, referenceTargets } from '../references/targets'
import { commentKindColor, COMMENT_KIND_LABELS } from './kinds'
import { chapterHeading, commentWhere, filterComments, groupByChapter, type CommentItem } from './list'
import { useCommentActions } from './useCommentActions'
import styles from './CommentsScreen.module.css'

// Tela "Comentários e referências" do livro (design: CommentsList.dc.html). Os
// comentários do idioma escolhido, em duas abas (Abertos e Resolvidos), com filtro por
// tipo e busca, agrupados por capítulo. Clicar num abre o painel à direita: "Ir ao
// trecho", Resolver (ou Reabrir) e Excluir. A terceira aba (R2) mostra as referências
// (os links no texto), com "Ir ao trecho" e "Abrir o destino".
// Tudo o que está na tela fica na rota (com replace, sem criar passos no Alt+←): ao
// voltar do manuscrito, a lista aparece como estava.

type CommentsRoute = Extract<BookRoute, { view: 'comments' }>

type ListState =
  | { status: 'loading' }
  | { status: 'ok'; comments: BookCommentEntry[] }
  | { status: 'failed'; message: string }

export function CommentsScreen({ route }: { route: CommentsRoute }) {
  const { folderName, state: bookState } = useOpenBook()
  const structure = useStructure()
  const { language } = structure
  const { navigate, replace } = useNavigation()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [references, setReferences] = useState<BookReference[] | null>(null)

  // Lê ao abrir e ao trocar de idioma. Antes, espera algum salvamento do texto que ainda
  // esteja a caminho (ao sair do manuscrito), para a marca de um comentário novo já
  // estar no disco e o lugar dele sair certo.
  useEffect(() => {
    if (!language) return
    let current = true // ignora uma resposta antiga, se outra leitura já começou
    void afterPendingSaves()
      .then(() =>
        Promise.all([
          window.inkbound.listBookComments(folderName, language),
          window.inkbound.listBookReferences(folderName, language).catch(() => null)
        ])
      )
      .catch((error: unknown) => [{ status: 'failed' as const, message: String(error) }, null] as const)
      .then(([result, found]) => {
        if (!current) return
        setList(
          result.status === 'ok'
            ? { status: 'ok', comments: result.comments }
            : { status: 'failed', message: result.message }
        )
        setReferences(found?.status === 'ok' ? found.references : [])
      })
    return () => {
      current = false
    }
  }, [folderName, language])

  // A lista muda aqui mesmo depois de resolver, reabrir, excluir e desfazer.
  const put = useCallback((comment: BookCommentEntry) => {
    setList((previous) => {
      if (previous.status !== 'ok') return previous
      const exists = previous.comments.some((item) => item.id === comment.id)
      return {
        status: 'ok',
        comments: exists
          ? previous.comments.map((item) => (item.id === comment.id ? comment : item))
          : [...previous.comments, comment]
      }
    })
  }, [])
  const remove = useCallback((id: string) => {
    setList((previous) =>
      previous.status === 'ok' ? { status: 'ok', comments: previous.comments.filter((item) => item.id !== id) } : previous
    )
  }, [])
  const actions = useCommentActions(folderName, put, remove)

  // Ao voltar do manuscrito (Alt+←), a lista rola até o comentário escolhido, que pode
  // estar mais abaixo. Uma vez só, quando a lista chega: depois, quem rola é você.
  const listRef = useRef<HTMLDivElement>(null)
  const scrolled = useRef(false)
  useEffect(() => {
    if (scrolled.current || list.status !== 'ok') return
    scrolled.current = true
    const row = route.commentId
      ? listRef.current?.querySelector(`[data-comment-row="${CSS.escape(route.commentId)}"]`)
      : route.referenceId
        ? listRef.current?.querySelector(`[data-reference-row="${CSS.escape(route.referenceId)}"]`)
        : null
    row?.scrollIntoView({ block: 'center' })
  }, [list.status, route.commentId, route.referenceId])

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />

  const nodes = structure.state.status === 'ok' ? structure.state.nodes : []
  const comments = list.status === 'ok' ? list.comments : []
  const resolvedTab = route.tab === 'resolved'
  const referencesTab = route.tab === 'references'
  const kind = route.kind ?? null
  const search = route.search ?? ''
  const shown = filterComments(comments, { resolved: resolvedTab, kind, search })
  const groups = groupByChapter(shown, nodes)
  const openCount = comments.filter((comment) => comment.resolvedAt === null).length
  const selected = referencesTab ? null : (comments.find((comment) => comment.id === route.commentId) ?? null)

  // A aba Referências: para onde leva cada uma, a busca e os grupos por capítulo.
  const targets = referenceTargets(nodes)
  const targetOf = (reference: BookReference) => findTarget(nodes, targets, reference.targetId)
  const targetLabel = (reference: BookReference) =>
    targetOf(reference)?.label ?? 'um lugar que não existe mais (talvez na lixeira)'
  const allReferences = references ?? []
  const shownReferences = filterReferences(allReferences, search, targetLabel)
  const selectedReference = referencesTab
    ? (allReferences.find((reference) => reference.referenceId === route.referenceId) ?? null)
    : null

  // Muda o que está na tela sem criar um passo no Alt+←.
  function update(changes: Partial<CommentsRoute>) {
    replace({ ...route, ...changes })
  }
  const close = () => update({ commentId: undefined, referenceId: undefined })
  const panelOpen = Boolean(selected || selectedReference)

  return (
    <div
      className={styles.screen}
      data-panel={panelOpen ? 'open' : undefined}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && panelOpen) {
          event.preventDefault()
          close()
        }
      }}
    >
      <div ref={listRef} className={styles.main}>
        <header className={styles.header}>
          <div className={styles.heading}>
            <h1 className={styles.title}>Comentários e referências</h1>
            <p className={styles.intro}>As anotações e os links que você deixou no texto.</p>
          </div>
          <div className={styles.tools}>
            <LanguageTabs withSideBySide={false} />
            <label className={styles.search}>
              <SearchIcon size={15} />
              <input
                type="search"
                value={search}
                placeholder={referencesTab ? 'Buscar nas referências' : 'Buscar nos comentários'}
                aria-label={referencesTab ? 'Buscar nas referências' : 'Buscar nos comentários'}
                onChange={(event) => update({ search: event.target.value || undefined })}
              />
            </label>
          </div>
        </header>

        <div role="tablist" aria-label="Comentários e referências" className={styles.tabs}>
          <button
            type="button"
            role="tab"
            aria-selected={!resolvedTab && !referencesTab}
            className={styles.tab}
            onClick={() => update({ tab: undefined, referenceId: undefined })}
          >
            Abertos <span className={styles.count}>{openCount}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={resolvedTab}
            className={styles.tab}
            onClick={() => update({ tab: 'resolved', referenceId: undefined })}
          >
            Resolvidos <span className={styles.count}>{comments.length - openCount}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={referencesTab}
            className={styles.tab}
            onClick={() => update({ tab: 'references', commentId: undefined })}
          >
            Referências <span className={styles.count}>{allReferences.length}</span>
          </button>
        </div>

        {referencesTab && (
          <>
            {references !== null && shownReferences.length === 0 && (
              <p className={styles.empty}>
                {search.trim() !== ''
                  ? `Nenhuma referência com “${search.trim()}”.`
                  : 'Nenhuma referência ainda. Selecione um trecho no manuscrito e aperte Ctrl+L.'}
              </p>
            )}
            <ReferenceGroups
              groups={groupReferences(shownReferences)}
              nodes={nodes}
              selectedId={selectedReference?.referenceId ?? null}
              targetLabel={targetLabel}
              onSelect={(reference) => update({ referenceId: reference.referenceId })}
            />
          </>
        )}

        {!referencesTab && (
          <div role="group" aria-label="Tipo" className={styles.kinds}>
            <button
              type="button"
              className={styles.kind}
              aria-pressed={kind === null}
              onClick={() => update({ kind: undefined })}
            >
              Todos os tipos
            </button>
            {COMMENT_KINDS.map((option) => (
              <button
                key={option}
                type="button"
                className={styles.kind}
                aria-pressed={kind === option}
                style={{ '--kind-color': commentKindColor(option) } as React.CSSProperties}
                // Clicar no tipo escolhido volta para todos.
                onClick={() => update({ kind: kind === option ? undefined : option })}
              >
                <span className={styles.dot} aria-hidden="true" />
                {COMMENT_KIND_LABELS[option]}
              </button>
            ))}
          </div>
        )}

        {list.status === 'failed' && !referencesTab && (
          <p className={styles.error}>Não foi possível ler os comentários. {list.message}</p>
        )}
        {list.status === 'ok' && !referencesTab && shown.length === 0 && (
          <p className={styles.empty}>{emptyMessage(resolvedTab, kind, search)}</p>
        )}
        {!referencesTab && groups.map((group) => (
          <section key={group.chapter?.id ?? 'sem-capitulo'} className={styles.group}>
            <h2 className={styles.groupTitle}>{chapterHeading(group.chapter)}</h2>
            {group.items.map((item) => (
              <CommentRow
                key={item.comment.id}
                item={item}
                resolvedTab={resolvedTab}
                selected={item.comment.id === selected?.id}
                onSelect={() => update({ commentId: item.comment.id })}
              />
            ))}
          </section>
        ))}
      </div>

      {selectedReference && (
        <ReferencePanel
          reference={selectedReference}
          nodes={nodes}
          targetLabel={targetLabel(selectedReference)}
          targetSceneId={targetOf(selectedReference)?.sceneId ?? null}
          onClose={close}
          onGo={() =>
            navigate({
              name: 'book',
              folderName,
              view: 'manuscript',
              sceneId: selectedReference.sceneId,
              referenceId: selectedReference.referenceId
            })
          }
          onOpenTarget={() => {
            const sceneId = targetOf(selectedReference)?.sceneId
            if (sceneId) navigate({ name: 'book', folderName, view: 'manuscript', sceneId })
          }}
        />
      )}
      {selected && (
        <CommentPanel
          comment={selected}
          nodes={nodes}
          onClose={close}
          onGo={() =>
            navigate({ name: 'book', folderName, view: 'manuscript', sceneId: selected.sceneId, commentId: selected.id })
          }
          onResolve={() => {
            close()
            void (selected.resolvedAt === null ? actions.resolve(selected) : actions.reopen(selected))
          }}
          onTrash={() => {
            close()
            void actions.trash(selected)
          }}
        />
      )}
    </div>
  )
}

interface RowProps {
  item: CommentItem<BookCommentEntry>
  resolvedTab: boolean
  selected: boolean
  onSelect(): void
}

/** Um comentário na lista: o trecho, o comentário e "Melhorar depois · Cena 2 · hoje". */
function CommentRow({ item, resolvedTab, selected, onSelect }: RowProps) {
  const { comment, scene, showScene } = item
  const when =
    resolvedTab && comment.resolvedAt ? `resolvido ${formatSince(comment.resolvedAt)}` : formatSince(comment.createdAt)
  const meta = [
    COMMENT_KIND_LABELS[comment.kind],
    showScene && scene ? itemLabel(scene) : null,
    when,
    comment.place ? null : 'o trecho não está mais no texto'
  ].filter(Boolean)

  return (
    <button
      type="button"
      className={styles.row}
      data-comment-row={comment.id}
      aria-pressed={selected}
      style={{ '--kind-color': commentKindColor(comment.kind) } as React.CSSProperties}
      onClick={onSelect}
    >
      <span className={styles.dot} aria-hidden="true" />
      <span className={styles.rowText}>
        {comment.quote && <span className={styles.quote}>“{comment.quote}”</span>}
        <span className={styles.body}>{comment.body}</span>
        <span className={styles.meta}>{meta.join(' · ')}</span>
      </span>
    </button>
  )
}

interface PanelProps {
  comment: BookCommentEntry
  nodes: StructureNode[]
  onClose(): void
  onGo(): void
  onResolve(): void
  onTrash(): void
}

/** O painel à direita: o comentário escolhido, onde ele está e as ações. */
function CommentPanel({ comment, nodes, onClose, onGo, onResolve, onTrash }: PanelProps) {
  return (
    <aside
      aria-label="Comentário escolhido"
      className={styles.panel}
      style={{ '--kind-color': commentKindColor(comment.kind) } as React.CSSProperties}
    >
      <div className={styles.panelHead}>
        <span className={styles.panelLabel}>{comment.resolvedAt ? 'COMENTÁRIO RESOLVIDO' : 'COMENTÁRIO'}</span>
        <button type="button" className={styles.close} aria-label="Fechar o painel" onClick={onClose}>
          <CloseIcon size={14} />
        </button>
      </div>

      <blockquote className={styles.panelBody}>{comment.body}</blockquote>

      <dl className={styles.details}>
        <div>
          <dt>Tipo</dt>
          <dd className={styles.kindValue}>
            <span className={styles.dot} aria-hidden="true" />
            {COMMENT_KIND_LABELS[comment.kind]}
          </dd>
        </div>
        {comment.quote && (
          <div>
            <dt>No trecho</dt>
            <dd className={styles.quote}>“{comment.quote}”</dd>
          </div>
        )}
        <div>
          <dt>Onde</dt>
          <dd>{commentWhere(comment, nodes)}</dd>
        </div>
      </dl>

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onGo}>
          Ir ao trecho
        </button>
        <button type="button" className={styles.secondary} onClick={onResolve}>
          {comment.resolvedAt ? 'Reabrir' : 'Resolver'}
        </button>
        <button type="button" className={styles.secondary} onClick={onTrash}>
          Excluir
        </button>
      </div>
    </aside>
  )
}

function emptyMessage(resolvedTab: boolean, kind: CommentKind | null, search: string): string {
  if (search.trim() !== '') return `Nenhum comentário com “${search.trim()}”.`
  const state = resolvedTab ? 'resolvido' : 'aberto'
  if (kind) return `Nenhum comentário ${state} do tipo ${COMMENT_KIND_LABELS[kind]}.`
  return resolvedTab
    ? 'Nenhum comentário resolvido.'
    : 'Nenhum comentário aberto. Selecione um trecho no manuscrito e aperte Ctrl+M.'
}
