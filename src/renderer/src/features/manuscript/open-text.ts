// O texto aberto no editor, para quem precisa salvá-lo de fora do editor:
// - antes de excluir um item (a conta de palavras precisa incluir o que acabou de ser digitado);
// - antes de fechar a janela.
// Só existe um editor aberto por vez: ele se registra aqui ao aparecer e sai ao fechar.

/** Salva o texto, se houver mudanças. Devolve false se não foi possível salvar. */
type Saver = () => Promise<boolean>

let current: Saver | null = null

/** O editor registra a função que salva o texto dele. Devolve a função que desfaz o registro. */
export function registerOpenText(save: Saver): () => void {
  current = save
  return () => {
    // Só desfaz se ainda for o mesmo: ao trocar de cena, o editor novo pode já ter se registrado.
    if (current === save) current = null
  }
}

/** Salva o texto aberto, se houver mudanças. Sem editor aberto, não há o que salvar: true. */
export function saveOpenText(): Promise<boolean> {
  return current ? current() : Promise.resolve(true)
}
