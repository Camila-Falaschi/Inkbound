import type { Language } from '../../../shared/book'
import type { CommentKind } from '../../../shared/comments'
import type { FragmentKind } from '../../../shared/library-data'
import type { NoteFilter } from '../features/notes/notes'

// Todas as telas do app, como um tipo do TypeScript.
// Cada tela é um objeto com "name"; telas que precisam de dados extras
// (ex.: qual livro está aberto) ganham outros campos quando existirem.
// Se uma tela nova for criada e esquecida em algum switch, o TypeScript avisa.
export type Route =
  // Início (V6): a tela que abre o app.
  | { name: 'home' }
  | { name: 'library' }
  | { name: 'new-book' }
  // Backup e Configurações (Aparência e Corretor): telas do trilho, fora de qualquer livro.
  | { name: 'backup' }
  | { name: 'settings' }
  // Stories Board e Commonplace: seções da biblioteca, fora de qualquer livro.
  // fromFragment: "Guardar como quest" — abre o formulário de seed nova a partir desse fragmento.
  // seedId: o aviso que recebe o foco (a quest de onde ela voltou com "← Stories Board").
  | { name: 'seeds'; fromFragment?: string; seedId?: string }
  // Uma quest aberta, numa tela só dela (ajuste 3): ocupa a janela toda, sem sidebar.
  // seedId: a quest na tela (← e → trocam por outra do quadro, sem criar passo no Alt+←).
  | { name: 'seed-reading'; seedId: string }
  // O conto de uma seed ("Pegue essa quest"): ocupa a janela toda, sem sidebar.
  | { name: 'seed-story'; seedId: string }
  // Commonplace. Os filtros ficam na rota (assim a leitura usa os mesmos do mural):
  // kind = só um tipo (sem = Tudo).
  | { name: 'commonplace'; kind?: FragmentKind }
  // Leitura: um fragmento por vez, com os filtros do mural. fragmentId: por onde começar.
  | { name: 'commonplace-reading'; kind?: FragmentKind; fragmentId?: string }
  | BookRoute

// Um livro aberto. "view" é a área do livro.
export type BookRoute =
  | { name: 'book'; folderName: string; view: 'overview' | 'edit' | 'trash' }
  // A página de Brainstorm do livro (uma só, sem idioma). writeAtEnd: abre com o cursor
  // no fim do texto, pronto para continuar escrevendo (ao promover uma seed a livro).
  | { name: 'book'; folderName: string; view: 'brainstorm'; writeAtEnd?: boolean }
  // Manuscrito: a cena aberta (null = nenhuma, ex.: livro ainda sem capítulos).
  // commentId / referenceId: "Ir ao trecho" da tela de Comentários (ou de outra
  // referência) — a folha rola até o trecho e abre o comentário (ou a referência).
  // findText / findParagraph: um trecho achado pela busca rápida (Ctrl+K) — a folha
  // rola até ele e ele fica selecionado.
  // language / writeAtEnd: "Continuar" do Início — abre no idioma em que ela escreveu
  // por último, com o cursor no fim do texto.
  | {
      name: 'book'
      folderName: string
      view: 'manuscript'
      sceneId: string | null
      commentId?: string
      referenceId?: string
      findText?: string
      findParagraph?: number
      language?: Language
      writeAtEnd?: boolean
    }
  // Histórico de versões do texto de uma cena (no idioma escolhido no Manuscrito).
  | { name: 'book'; folderName: string; view: 'history'; sceneId: string }
  // Personagens do livro. characterId: o da ficha aberta (sem = o primeiro da lista).
  | { name: 'book'; folderName: string; view: 'characters'; characterId?: string }
  // Linha do tempo do livro. eventId: o evento aberto no painel; start: o painel do marco
  // "A história começa" (sem os dois = painel fechado). characterId: a aba "Por personagem",
  // só com os eventos dele (sem = a aba "A história toda").
  | { name: 'book'; folderName: string; view: 'timeline'; eventId?: string; start?: boolean; characterId?: string }
  // Lugares do livro. placeId: o da ficha aberta (sem = o primeiro da lista).
  | { name: 'book'; folderName: string; view: 'places'; placeId?: string }
  // Notas do livro ("Ideias que ainda não estão no manuscrito"). filter: o filtro do
  // topo (sem = todas), na rota para o Alt+← voltar com ele.
  | { name: 'book'; folderName: string; view: 'notes'; filter?: NoteFilter }
  // Ilustrações do livro (D8a). illustrationId: a do painel (sem = painel fechado).
  | { name: 'book'; folderName: string; view: 'illustrations'; illustrationId?: string }
  // Comentários e referências do livro, no idioma escolhido. O que está na tela fica na
  // rota, para o Alt+← voltar à lista como estava: a aba (sem = comentários abertos), o
  // tipo (sem = todos), a busca e o escolhido (o do painel: um comentário ou uma referência).
  | {
      name: 'book'
      folderName: string
      view: 'comments'
      tab?: 'resolved' | 'references'
      kind?: CommentKind
      search?: string
      commentId?: string
      referenceId?: string
    }

// Duas rotas são a mesma tela quando todos os campos são iguais
// (campo a campo, sem depender da ordem em que foram escritos).
export function sameRoute(a: Route, b: Route): boolean {
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = new Set([...Object.keys(left), ...Object.keys(right)])
  return [...keys].every((key) => left[key] === right[key])
}
