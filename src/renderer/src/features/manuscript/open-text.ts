// Os textos abertos nos editores, para quem precisa salvá-los de fora dos editores:
// - antes de excluir um item (a conta de palavras precisa incluir o que acabou de ser digitado);
// - antes de fechar a janela.
// Normalmente há um editor aberto; no modo lado a lado, dois (um por idioma).
// Cada editor se registra aqui ao aparecer e sai ao fechar.

/** Salva o texto, se houver mudanças. Devolve false se não foi possível salvar. */
type Saver = () => Promise<boolean>

const savers = new Set<Saver>()

/** O editor registra a função que salva o texto dele. Devolve a função que desfaz o registro. */
export function registerOpenText(save: Saver): () => void {
  savers.add(save)
  return () => {
    savers.delete(save)
  }
}

/**
 * Salva todos os textos abertos, ao mesmo tempo. Devolve false se algum não pôde
 * ser salvo. Sem editor aberto, não há o que salvar: true.
 */
export async function saveOpenText(): Promise<boolean> {
  const results = await Promise.all([...savers].map((save) => save()))
  return results.every(Boolean)
}
