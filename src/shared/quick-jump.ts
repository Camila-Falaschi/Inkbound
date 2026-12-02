// A busca rápida (Ctrl+K, etapa D2): o que o main devolve quando procura no texto do
// manuscrito. (Os nomes — capítulos, personagens, lugares, eventos, notas — a tela
// procura sozinha, nas listas que já tem.)

/** Um trecho do manuscrito onde a busca aparece. */
export interface TextHit {
  sceneId: string
  chapterNumber: number
  /** O número da cena no capítulo, ou null se o capítulo tem uma cena só (ela fica escondida). */
  sceneNumber: number | null
  /** O parágrafo onde está (1 = o primeiro, contando os vazios). */
  paragraph: number
  /** O pedaço do parágrafo em volta do que foi achado ("…queimou as lanternas até o amanhecer…"). */
  snippet: string
}

export type TextSearchResult = { status: 'ok'; hits: TextHit[] } | { status: 'failed'; message: string }
