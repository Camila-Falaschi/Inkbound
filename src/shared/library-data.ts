// Tipos do banco da biblioteca (Stories Board e Commonplace), usados pelos dois lados.
//
// Ajuste 4 (2026-12-14): o pull das quests e os humores (das quests e dos fragmentos)
// saíram do app. Os humores de antes continuam guardados no arquivo da biblioteca (as
// tabelas mood, fragment_mood e seed_mood), só não são mais lidos nem mudados: se um
// dia voltarem, voltam como estavam. O pull saiu também do arquivo na migração 8
// (ajuste 15, 2026-12-17), a pedido dela.

import type { Language } from './book'
import type { RichTextDoc } from './rich-text'
import { searchKey } from './search'

/** Quantos itens há em cada seção (para a sidebar). */
export interface LibraryCounts {
  /** Fragmentos do Commonplace (fora da lixeira). */
  fragments: number
  /** Seeds no quadro (fora da lixeira e ainda não promovidas a livro). */
  seeds: number
  /** Nomes da Guild (fora da lixeira). */
  names: number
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
  /** Opcional: vazio = sem título. */
  title: string
  text: string
  /** De quem é a citação. Vazio nos outros tipos. */
  source: string
  /** O que a palavra quer dizer. Vazio nos outros tipos. */
  meaning: string
  /** As tags dele (os números), na ordem da lista de tags. */
  tagIds: number[]
  createdAt: string
  updatedAt: string
}

/** O que a tela manda para criar ou editar um fragmento. */
export interface FragmentInput {
  kind: FragmentKind
  title: string
  text: string
  source: string
  meaning: string
  tagIds: number[]
}

/** Uma tag do Commonplace (ajuste 42), criada por ela: "Poemas", "Bastidores"... */
export interface Tag {
  id: number
  name: string
}

export const TAG_NAME_MAX = 30

/** O nome sem maiúsculas nem acentos: "Diálogos" e "dialogos" são a mesma tag. */
export function tagKey(name: string): string {
  return searchKey(name).trim().replace(/\s+/g, ' ')
}

/** Resposta ao criar uma tag. Se já havia uma com esse nome, vem ela. */
export type AddTagResult = { status: 'ok'; tag: Tag } | { status: 'failed'; message: string }

/** Resposta ao renomear ou juntar tags. */
export type ChangeTagResult = { status: 'ok' } | { status: 'failed'; message: string }

/** Resposta ao excluir uma tag. deletedAt: a data da exclusão, para o Desfazer. */
export type TrashTagResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

/** Resposta ao pedido da lista de fragmentos (mais novos primeiro), com todas as tags. */
export type FragmentListResult =
  | { status: 'ok'; fragments: Fragment[]; tags: Tag[] }
  | { status: 'failed'; message: string }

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

// --- Stories Board ---------------------------------------------------------------------

/** Tamanhos de seed: flash, conto, novela, pode virar livro. */
export const SEED_SIZES = ['flash', 'short', 'novella', 'book'] as const

export type SeedSize = (typeof SEED_SIZES)[number]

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
  /** O número da quest no quadro ("Nº 07"): na ordem em que foram pregadas, sem repetir. */
  number: number
  /** Opcional: sem título, as primeiras palavras da ideia fazem as vezes. */
  title: string
  /** A ideia, em uma ou duas linhas. */
  premise: string
  /** Opcional: o que deu a ideia (a música que tocava, uma cena), uma por linha. Vazio = não anotada. */
  inspiration: string
  /** null = ainda não sei. */
  size: SeedSize | null
  /** Fragmentos anexados (fora da lixeira), na ordem em que foram anexados. */
  fragments: SeedFragment[]
  /** O conto, se a quest já foi aceita ("Pegue essa quest"); null = ainda não. */
  story: SeedStorySummary | null
  createdAt: string
  updatedAt: string
}

/** O que o papel do quadro mostra do conto: o sinal discreto ("642 palavras"). */
export interface SeedStorySummary {
  wordCount: number
  /** Quando a quest foi aceita. */
  takenAt: string
}

/** O que a tela manda para criar ou editar uma seed. */
export interface SeedInput {
  title: string
  premise: string
  inspiration: string
  size: SeedSize | null
  /** Os fragmentos anexados, na ordem. */
  fragmentIds: string[]
}

/** Resposta ao pedido do quadro (pelo número: a Nº 01 primeiro). */
export type SeedListResult = { status: 'ok'; seeds: Seed[] } | { status: 'failed'; message: string }

/** Resposta ao criar uma seed. */
export type AddSeedResult = { status: 'added'; seed: Seed } | { status: 'failed'; message: string }

/** Resposta ao editar uma seed. */
export type EditSeedResult = { status: 'saved'; seed: Seed } | { status: 'failed'; message: string }

/** Resposta ao excluir uma seed. deletedAt: a data da exclusão, para o Desfazer. */
export type TrashSeedResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

/** Resposta ao desfazer a exclusão de uma seed. */
export type RestoreSeedResult = { status: 'restored' } | { status: 'failed'; message: string }

// --- O conto de uma seed ---------------------------------------------------------------
// Até o AJ20 (2026-12-18), "Pegue essa quest" abria um conto à parte, e virar livro era
// outro passo. Agora a quest vira livro na hora; os contos começados antes continuam
// guardados e vão junto para o Brainstorm quando a quest vira livro.

/** O conto de uma seed: um texto só, sem capítulos, num idioma. */
export interface SeedStory {
  seedId: string
  /** O idioma do texto (o corretor do Windows e, ao promover, o idioma do livro). */
  language: Language
  /** Opcional. */
  title: string
  /** O texto no formato do editor; null = ainda vazio. */
  doc: RichTextDoc | null
  wordCount: number
  /** Quando a quest foi aceita. */
  takenAt: string
  updatedAt: string
}

/** Resposta ao "Pegue essa quest" (a quest vira livro): a pasta e o título do livro novo. */
export type PromoteSeedResult =
  | { status: 'promoted'; folderName: string; title: string }
  | { status: 'failed'; message: string }

/** Um dia da constelação da semana no Início: "2026-12-08" e se ela escreveu nele. */
export interface WritingDay {
  date: string
  wrote: boolean
}
