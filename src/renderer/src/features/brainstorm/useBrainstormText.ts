import { useEffect, useState } from 'react'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { afterPendingSaves } from '../manuscript/open-text'

// Lê o texto gravado do Brainstorm de um livro. Usado pela página do Brainstorm
// (para editar) e pelo painel ao lado do manuscrito (só para consultar).

export type BrainstormText =
  | { status: 'loading' }
  | { status: 'ok'; doc: RichTextDoc | null }
  | { status: 'failed'; message: string }

/**
 * O Brainstorm do livro, lido do disco quando o componente aparece. Se o texto não
 * puder ser lido, quem usa mostra o erro em vez de uma página vazia (que, salva por
 * cima, apagaria o que estava lá). Antes, espera os salvamentos em andamento (ex.:
 * o da página do Brainstorm, ao voltar dela para o manuscrito com o painel aberto).
 */
export function useBrainstormText(folderName: string): BrainstormText {
  const [text, setText] = useState<BrainstormText>({ status: 'loading' })

  useEffect(() => {
    let current = true // ignora a resposta se a pessoa já saiu deste livro
    void afterPendingSaves()
      .then(() => window.inkbound.getBrainstorm(folderName))
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (!current) return
        setText(
          result.status === 'ok' ? { status: 'ok', doc: result.doc } : { status: 'failed', message: result.message }
        )
      })
    return () => {
      current = false
    }
  }, [folderName])

  return text
}
