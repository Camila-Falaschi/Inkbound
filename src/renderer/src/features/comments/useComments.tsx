import type { AnyExtension, Editor } from '@tiptap/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { BookComment, CommentKind } from '../../../../shared/comments'
import { useToast } from '../../components/Toast'
import { useOpenBook } from '../book/OpenBookProvider'
import { extensionsWithComments } from '../manuscript/extensions'
import { commentRangesIn, markComment, refreshCommentHighlights } from './comment-mark'
import { CommentCard, CommentComposer } from './CommentPopover'

// Os comentários de um texto do manuscrito (uma cena num idioma) na tela:
// - useTextComments: a lista (lida do banco) e as extensões do editor, que desenham
//   o destaque dos comentários abertos;
// - useCommenting: comentar (Ctrl+M ou o botão "Comentar"), ver um comentário ao
//   clicar no trecho destacado, editar, resolver e excluir (com Desfazer).

const POPOVER_WIDTH = 360

export interface TextComments {
  folderName: string
  language: Language
  sceneId: string
  /** Os comentários deste texto (fora da lixeira), pelo id. */
  byId: Map<string, BookComment>
  /** As extensões do editor deste texto (criadas uma vez por editor). */
  extensions: AnyExtension[]
  put(comment: BookComment): void
  remove(id: string): void
}

/** Lê os comentários de uma cena num idioma e prepara as extensões do editor dela. */
export function useTextComments(language: Language, sceneId: string): TextComments {
  const { folderName } = useOpenBook()
  const showToast = useToast()
  const [byId, setById] = useState<Map<string, BookComment>>(() => new Map())
  // A lista mais nova, para o destaque ler na hora de ser desenhado.
  const latest = useRef(byId)
  latest.current = byId
  const [extensions] = useState(() =>
    extensionsWithComments((id) => {
      const comment = latest.current.get(id)
      return comment ? { kind: comment.kind, resolved: comment.resolvedAt !== null } : undefined
    })
  )

  useEffect(() => {
    let current = true
    void window.inkbound
      .listComments(folderName, language, sceneId)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (!current) return
        if (result.status === 'failed') {
          showToast(`Não foi possível ler os comentários deste texto. ${result.message}`, { tone: 'error' })
          return
        }
        setById(new Map(result.comments.map((comment) => [comment.id, comment])))
      })
    return () => {
      current = false
    }
  }, [folderName, language, sceneId, showToast])

  const put = useCallback((comment: BookComment) => {
    setById((previous) => new Map(previous).set(comment.id, comment))
  }, [])
  const remove = useCallback((id: string) => {
    setById((previous) => {
      const next = new Map(previous)
      next.delete(id)
      return next
    })
  }, [])

  return { folderName, language, sceneId, byId, extensions, put, remove }
}

/** O quadrinho aberto: escrever um comentário novo, ver um ou editar um. */
type Open =
  | { mode: 'new'; from: number; to: number; quote: string }
  | { mode: 'view'; id: string }
  | { mode: 'edit'; id: string }

/**
 * Comentar no texto: devolve "start" (para o botão "Comentar"), se dá para comentar
 * agora e o quadrinho ("layer"), que quem usa põe dentro da folha (position: relative).
 */
export function useCommenting(editor: Editor, comments: TextComments, paper: React.RefObject<HTMLElement | null>) {
  const showToast = useToast()
  const [open, setOpen] = useState<Open | null>(null)
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null)
  const byId = useRef(comments.byId)
  byId.current = comments.byId
  const { folderName, language, sceneId, put, remove } = comments

  // O destaque acompanha a lista (comentário novo, resolvido, excluído...).
  useEffect(() => refreshCommentHighlights(editor), [editor, comments.byId])

  /** Abre o quadrinho para comentar o trecho selecionado. */
  const start = useCallback(() => {
    const { from, to, empty } = editor.state.selection
    if (empty) return
    const quote = editor.state.doc.textBetween(from, to, ' ', ' ')
    if (quote.trim() === '') return
    setOpen({ mode: 'new', from, to, quote })
  }, [editor])

  // Ctrl+M comenta (atalho do design), com o cursor neste texto.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey && !event.shiftKey && !event.altKey && event.code === 'KeyM' && editor.isFocused) {
        event.preventDefault()
        start()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editor, start])

  // Clicar num trecho destacado abre o comentário (se não estiver selecionando texto).
  useEffect(() => {
    const dom = editor.view.dom
    function onClick(event: MouseEvent) {
      if (!editor.state.selection.empty) return
      const target = event.target instanceof HTMLElement ? event.target.closest('[data-open-comment]') : null
      const id = target?.getAttribute('data-open-comment')
      if (id && byId.current.has(id)) setOpen({ mode: 'view', id })
    }
    dom.addEventListener('click', onClick)
    return () => dom.removeEventListener('click', onClick)
  }, [editor])

  // O quadrinho fica logo abaixo do fim do trecho, alinhado com o começo dele, sem
  // passar das bordas da folha. Roda antes de a tela ser pintada (sem piscar).
  useLayoutEffect(() => {
    const box = paper.current
    if (!open || !box) {
      setPlace(null)
      return
    }
    const range =
      open.mode === 'new' ? open : commentRangesIn(editor.state.doc).find((item) => item.commentId === open.id)
    if (!range) {
      setPlace(null)
      return
    }
    const rect = box.getBoundingClientRect()
    const start = editor.view.coordsAtPos(range.from)
    const end = editor.view.coordsAtPos(range.to)
    setPlace({
      top: end.bottom - rect.top + 8,
      left: Math.max(16, Math.min(start.left - rect.left, rect.width - POPOVER_WIDTH - 16))
    })
  }, [open, editor, paper])

  const close = useCallback(() => setOpen(null), [])

  async function saveNew(kind: CommentKind, body: string): Promise<boolean> {
    if (open?.mode !== 'new') return false
    const { from, to, quote } = open
    const result = await window.inkbound
      .addComment(folderName, language, sceneId, { kind, body, quote })
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível guardar o comentário. ${result.message}`, { tone: 'error' })
      return false
    }
    put(result.comment)
    // A marca vai para o texto (o salvamento automático grava junto com o resto).
    const end = Math.min(to, editor.state.doc.content.size)
    markComment(editor, from, end, result.comment.id)
    setOpen(null)
    // O cursor vai para o fim do trecho: sem a seleção por cima, o destaque aparece.
    editor.chain().focus().setTextSelection(end).run()
    return true
  }

  async function saveEdit(id: string, kind: CommentKind, body: string): Promise<boolean> {
    const result = await window.inkbound
      .editComment(folderName, id, { kind, body })
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível salvar o comentário. ${result.message}`, { tone: 'error' })
      return false
    }
    put(result.comment)
    setOpen({ mode: 'view', id })
    return true
  }

  // Resolver: o destaque some, o comentário fica guardado. O aviso oferece Desfazer.
  async function resolve(comment: BookComment) {
    setOpen(null)
    const result = await window.inkbound
      .resolveComment(folderName, comment.id, true)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível resolver o comentário. ${result.message}`, { tone: 'error' })
      return
    }
    put(result.comment)
    showToast('Comentário resolvido.', {
      action: {
        label: 'Desfazer',
        onClick: () =>
          void window.inkbound.resolveComment(folderName, comment.id, false).then((undone) => {
            if (undone.status === 'saved') put(undone.comment)
            else showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
          })
      }
    })
  }

  // Excluir: vai para a lixeira, com Desfazer. A marca fica no texto (sem destaque),
  // para o Desfazer devolver o comentário no mesmo trecho.
  async function trash(comment: BookComment) {
    setOpen(null)
    const result = await window.inkbound
      .trashComment(folderName, comment.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir o comentário. ${result.message}`, { tone: 'error' })
      return
    }
    remove(comment.id)
    showToast('Comentário excluído.', {
      action: {
        label: 'Desfazer',
        onClick: () =>
          void window.inkbound.restoreComment(folderName, comment.id, result.deletedAt).then((undone) => {
            if (undone.status === 'restored') put(comment)
            else showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
          })
      }
    })
  }

  let content: React.ReactNode = null
  if (open?.mode === 'new') {
    content = <CommentComposer quote={open.quote} onSave={saveNew} onCancel={close} />
  } else if (open) {
    const comment = comments.byId.get(open.id)
    if (comment && open.mode === 'edit') {
      content = (
        <CommentComposer
          quote={comment.quote}
          initial={{ kind: comment.kind, body: comment.body }}
          onSave={(kind, body) => saveEdit(comment.id, kind, body)}
          onCancel={() => setOpen({ mode: 'view', id: comment.id })}
        />
      )
    } else if (comment) {
      content = (
        <CommentCard
          comment={comment}
          onEdit={() => setOpen({ mode: 'edit', id: comment.id })}
          onResolve={() => void resolve(comment)}
          onTrash={() => void trash(comment)}
          onClose={close}
        />
      )
    }
  }

  const layer = content && (
    <div
      // Até saber onde fica, existe (para medir) mas não aparece.
      style={
        place
          ? { position: 'absolute', zIndex: 3, top: place.top, left: place.left }
          : { position: 'absolute', visibility: 'hidden' }
      }
    >
      {content}
    </div>
  )

  return { start, layer }
}
