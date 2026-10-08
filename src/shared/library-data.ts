// Tipos do banco da biblioteca (Story Seeds e Commonplace), usados pelos dois lados.

/** Quantos itens há em cada seção (para a sidebar). */
export interface LibraryCounts {
  /** Fragmentos do Commonplace (fora da lixeira). */
  fragments: number
  /** Seeds no quadro (fora da lixeira e ainda não promovidas a livro). */
  seeds: number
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
  createdAt: string
  updatedAt: string
}

/** O que a tela manda para criar ou editar um fragmento. */
export interface FragmentInput {
  kind: FragmentKind
  text: string
  source: string
  meaning: string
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
