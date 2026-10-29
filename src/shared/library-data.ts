// Tipos do banco da biblioteca (Story Seeds e Commonplace), usados pelos dois lados.

/** Quantos itens há em cada seção (para a sidebar). */
export interface LibraryCounts {
  /** Fragmentos do Commonplace (fora da lixeira). */
  fragments: number
  /** Seeds no quadro (fora da lixeira e ainda não promovidas a livro). */
  seeds: number
  /** Humores em uso (com pelo menos um fragmento fora da lixeira), os mais usados primeiro. */
  moods: MoodCount[]
  /**
   * Sugestões do campo de humor: os humores em uso em fragmentos OU em seeds do quadro,
   * os mais usados primeiro. (A seção HUMORES usa "moods", só dos fragmentos: ela filtra o mural.)
   */
  moodSuggestions: string[]
}

/** Um humor e quantos fragmentos o usam. */
export interface MoodCount {
  name: string
  count: number
}

/** Resposta ao abrir o banco da biblioteca. */
export type LibraryDataResult =
  | { status: 'ok'; counts: LibraryCounts }
  /** O arquivo está danificado. latestCopyAt: a cópia de segurança mais recente (ISO), se houver. */
  | { status: 'damaged'; message: string; latestCopyAt: string | null }
  | { status: 'failed'; message: string }

/** Resposta de restaurar a cópia de segurança do banco da biblioteca. */
export type RestoreLibraryDataResult =
  | { status: 'restored'; copyCreatedAt: string }
  | { status: 'failed'; message: string }

// --- Commonplace -------------------------------------------------------------------

/** Tipos de fragmento, na ordem dos filtros do mural. */
export const FRAGMENT_KINDS = ['phrase', 'quote', 'word', 'music'] as const

/** Frase, citação (com fonte), palavra (com significado) ou nota musical (descrição em texto). */
export type FragmentKind = (typeof FRAGMENT_KINDS)[number]

/** Um fragmento do Commonplace, como as telas recebem. */
export interface Fragment {
  id: string
  kind: FragmentKind
  text: string
  /** De quem é a citação. Vazio nos outros tipos. */
  source: string
  /** O que a palavra quer dizer. Vazio nos outros tipos. */
  meaning: string
  /** Humores, na ordem em que foram escritos ("melancolia", "mar"). */
  moods: string[]
  createdAt: string
  updatedAt: string
}

/** O que a tela manda para criar ou editar um fragmento. */
export interface FragmentInput {
  kind: FragmentKind
  text: string
  source: string
  meaning: string
  moods: string[]
}

// --- Humores --------------------------------------------------------------------------

/** Tamanho máximo do nome de um humor. */
export const MAX_MOOD_LENGTH = 40

/**
 * Arruma o nome de um humor: sem espaços nas pontas, um espaço só entre as
 * palavras e tudo em minúsculas ("  Mar  Aberto " → "mar aberto").
 * Assim "Mar" e "mar" são sempre o mesmo humor.
 */
export function normalizeMoodName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')
}

/** Arruma uma lista de humores: cada nome arrumado, sem vazios e sem repetidos (fica o primeiro). */
export function cleanMoodList(names: readonly string[]): string[] {
  const cleaned = names.map(normalizeMoodName).filter((name) => name !== '')
  return [...new Set(cleaned)]
}

/** Resposta ao pedido da lista de fragmentos (mais novos primeiro). */
export type FragmentListResult = { status: 'ok'; fragments: Fragment[] } | { status: 'failed'; message: string }

/** Resposta ao criar um fragmento. */
export type AddFragmentResult = { status: 'added'; fragment: Fragment } | { status: 'failed'; message: string }

/** Resposta ao editar um fragmento. */
export type EditFragmentResult = { status: 'saved'; fragment: Fragment } | { status: 'failed'; message: string }

/** Resposta ao excluir um fragmento. deletedAt: a data da exclusão, para o Desfazer. */
export type TrashFragmentResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

/** Resposta ao desfazer a exclusão de um fragmento. */
export type RestoreFragmentResult = { status: 'restored' } | { status: 'failed'; message: string }

/** Resposta ao pedido do fragmento do dia (null = ainda não há fragmentos). */
export type FragmentOfTheDayResult = { status: 'ok'; fragment: Fragment | null } | { status: 'failed'; message: string }

// --- Story Seeds -----------------------------------------------------------------------

/** Tamanhos de seed: flash, conto, novela, pode virar livro. */
export const SEED_SIZES = ['flash', 'short', 'novella', 'book'] as const

export type SeedSize = (typeof SEED_SIZES)[number]

/** O pull vai de 1 (puxa pouco) a 3 (puxa muito): o quanto a ideia puxa você. */
export const MAX_PULL = 3

/** Um fragmento anexado a uma seed: o suficiente para mostrar o texto dele. */
export interface SeedFragment {
  id: string
  kind: FragmentKind
  text: string
  source: string
  meaning: string
}

/** Uma seed do quadro, como as telas recebem. */
export interface Seed {
  id: string
  /** Opcional: sem título, as primeiras palavras da ideia fazem as vezes. */
  title: string
  /** A ideia, em uma ou duas linhas. */
  premise: string
  /** null = ainda não sei. */
  size: SeedSize | null
  /** De 1 a 3. */
  pull: number
  moods: string[]
  /** Fragmentos anexados (fora da lixeira), na ordem em que foram anexados. */
  fragments: SeedFragment[]
  createdAt: string
  updatedAt: string
}

/** O que a tela manda para criar ou editar uma seed. */
export interface SeedInput {
  title: string
  premise: string
  size: SeedSize | null
  pull: number
  moods: string[]
  /** Os fragmentos anexados, na ordem. */
  fragmentIds: string[]
}

/** Resposta ao pedido do quadro (as que mais puxam primeiro). */
export type SeedListResult = { status: 'ok'; seeds: Seed[] } | { status: 'failed'; message: string }

/** Resposta ao criar uma seed. */
export type AddSeedResult = { status: 'added'; seed: Seed } | { status: 'failed'; message: string }

/** Resposta ao editar uma seed. */
export type EditSeedResult = { status: 'saved'; seed: Seed } | { status: 'failed'; message: string }

/** Resposta ao excluir uma seed. deletedAt: a data da exclusão, para o Desfazer. */
export type TrashSeedResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

/** Resposta ao desfazer a exclusão de uma seed. */
export type RestoreSeedResult = { status: 'restored' } | { status: 'failed'; message: string }
