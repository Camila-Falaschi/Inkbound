import { useCallback } from 'react'
import type { BookComment } from '../../../../shared/comments'
import { useToast } from '../../components/Toast'

// Resolver, reabrir e excluir um comentário, com o aviso e o Desfazer. Usado no texto
// (useCommenting) e na tela "Comentários". Quem usa diz como a lista dele muda:
// put = o comentário mudou ou voltou; remove = saiu da lista.
// "T" deixa a tela guardar mais coisas junto do comentário (o lugar do trecho, por
// exemplo): o que vem do banco é misturado por cima, e o resto fica.

export function useCommentActions<T extends BookComment>(
  folderName: string,
  put: (comment: T) => void,
  remove: (id: string) => void
) {
  const showToast = useToast()

  const setResolved = useCallback(
    async (comment: T, resolved: boolean) => {
      const result = await window.inkbound.resolveComment(folderName, comment.id, resolved).catch(failed)
      if (result.status === 'failed') {
        const verb = resolved ? 'resolver' : 'reabrir'
        showToast(`Não foi possível ${verb} o comentário. ${result.message}`, { tone: 'error' })
        return
      }
      put({ ...comment, ...result.comment })
      showToast(resolved ? 'Comentário resolvido.' : 'Comentário reaberto.', {
        action: {
          label: 'Desfazer',
          onClick: () =>
            void window.inkbound
              .resolveComment(folderName, comment.id, !resolved)
              .catch(failed)
              .then((undone) => {
                if (undone.status === 'saved') put({ ...comment, ...undone.comment })
                else showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
              })
        }
      })
    },
    [folderName, put, showToast]
  )

  // Excluir: vai para a lixeira, com Desfazer. No texto, a marca fica (sem destaque),
  // para o Desfazer devolver o comentário no mesmo trecho.
  const trash = useCallback(
    async (comment: T) => {
      const result = await window.inkbound.trashComment(folderName, comment.id).catch(failed)
      if (result.status === 'failed') {
        showToast(`Não foi possível excluir o comentário. ${result.message}`, { tone: 'error' })
        return
      }
      remove(comment.id)
      showToast('Comentário excluído.', {
        action: {
          label: 'Desfazer',
          onClick: () =>
            void window.inkbound
              .restoreComment(folderName, comment.id, result.deletedAt)
              .catch(failed)
              .then((undone) => {
                if (undone.status === 'restored') put(comment)
                else showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
              })
        }
      })
    },
    [folderName, put, remove, showToast]
  )

  const resolve = useCallback((comment: T) => setResolved(comment, true), [setResolved])
  const reopen = useCallback((comment: T) => setResolved(comment, false), [setResolved])
  return { resolve, reopen, trash }
}

// Um erro inesperado (o pedido nem chegou) vira a mesma resposta de falha dos canais.
function failed(error: unknown) {
  return { status: 'failed' as const, message: String(error) }
}
