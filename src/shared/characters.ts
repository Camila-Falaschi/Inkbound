// Personagens do livro, usados pelos dois lados (ver a migração 006).
//
// Um personagem é do livro e vale para os dois idiomas (como o Brainstorm, não tem
// versão em português e em inglês). As "informações básicas" são campos livres
// ("Idade: 24", "Magia: fogo"), criados por ela, na ordem da ficha.

/** Uma informação básica: o nome do campo e o que está escrito nele. */
export interface CharacterField {
  label: string
  value: string
}

/**
 * Uma relação vista da ficha de um personagem: com quem e o que essa pessoa é deste
 * ("Kael · irmão" na ficha da Luna). A mesma relação aparece na ficha do outro, com o
 * nome do outro lado ("Luna · irmã").
 */
export interface CharacterRelation {
  id: string
  /** O outro personagem. */
  otherId: string
  /** O que o outro é deste personagem (pode estar vazio). */
  label: string
}

/** Uma relação como fica guardada (para o Desfazer de "tirar a relação"). */
export interface RelationInput {
  /** A ficha onde a relação foi criada. */
  fromId: string
  toId: string
  /** O que toId é de fromId ("irmão"). */
  label: string
  /** O que fromId é de toId ("irmã"); pode ficar vazio. */
  backLabel: string
}

/** Um personagem, como as telas recebem. ("BookCharacter" para não confundir com "caractere".) */
export interface BookCharacter {
  id: string
  /** Pode estar vazio (a tela mostra "Sem nome"). */
  name: string
  /** O papel: "Protagonista", "Irmão da Luna". */
  role: string
  /** Uma linha: "Também chamada de Lu pelo irmão." */
  summary: string
  /** "Também chamado de": outros nomes ("Lu", "a cartógrafa"), usados nas aparições. */
  aliases: string[]
  /** true = principal; false = secundário. */
  main: boolean
  fields: CharacterField[]
  notes: string
  /** As relações com outros personagens (fora da lixeira), da mais antiga à mais nova. */
  relations: CharacterRelation[]
  /** A imagem do retrato (D7), pronta para a tela ("data:image/jpeg;base64,..."), ou null (a inicial). */
  portrait: string | null
  createdAt: string
  updatedAt: string
}

/** O que a ficha manda para salvar (o personagem inteiro, como está na tela; as relações têm canais próprios). */
export interface CharacterInput {
  name: string
  role: string
  summary: string
  aliases: string[]
  main: boolean
  fields: CharacterField[]
  notes: string
}

/** O nome para mostrar: "Sem nome" enquanto ela não escreveu um. */
export function characterName(character: { name: string }): string {
  return character.name.trim() || 'Sem nome'
}

/**
 * Ordem da lista (e do Markdown do backup): os principais primeiro; dentro de cada
 * grupo, por nome, sem diferenciar maiúsculas nem acentos; os sem nome no fim.
 */
export function compareCharacters(a: BookCharacter, b: BookCharacter): number {
  if (a.main !== b.main) return a.main ? -1 : 1
  const nameA = a.name.trim()
  const nameB = b.name.trim()
  if ((nameA === '') !== (nameB === '')) return nameA === '' ? 1 : -1
  return nameA.localeCompare(nameB, 'pt-BR', { sensitivity: 'base' }) || a.createdAt.localeCompare(b.createdAt)
}

/** As informações com que todo personagem novo começa (dá para renomear ou tirar). */
export const SUGGESTED_FIELDS = ['Idade', 'Espécie', 'Ocupação'] as const

export type CharacterListResult = { status: 'ok'; characters: BookCharacter[] } | { status: 'failed'; message: string }

/** Tipos de imagem guardados no retrato (a imagem é reduzida e regravada num destes). */
export const PORTRAIT_TYPES = ['image/jpeg', 'image/png'] as const

/** Resposta ao escolher a imagem do retrato: cancelled = ela fechou a janela sem escolher. */
export type PortraitResult =
  | { status: 'saved'; character: BookCharacter }
  | { status: 'cancelled' }
  | { status: 'failed'; message: string }

export type SaveCharacterResult = { status: 'saved'; character: BookCharacter } | { status: 'failed'; message: string }

/** Resposta ao excluir. deletedAt: a data da exclusão, para o Desfazer. */
export type TrashCharacterResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

export type RestoreCharacterResult = { status: 'restored' } | { status: 'failed'; message: string }

/**
 * Um capítulo do livro na conta de aparições de um personagem (na ordem do livro).
 * Aparecer = o nome ou um apelido está no texto do capítulo, como palavra inteira e
 * escrito igual (mesmas maiúsculas e acentos).
 */
export interface ChapterAppearance {
  chapterId: string
  /** O número do capítulo no livro (Capítulo 1, 2...). */
  number: number
  title: string
  /** A cena para abrir: a primeira em que o personagem aparece (ou a primeira do capítulo). */
  sceneId: string | null
  appears: boolean
}

export type AppearancesResult = { status: 'ok'; chapters: ChapterAppearance[] } | { status: 'failed'; message: string }

/**
 * Resposta ao criar ou tirar uma relação: os personagens de novo (a relação muda as
 * duas fichas) e a relação como estava guardada (para o Desfazer de tirar).
 */
export type RelationChangeResult =
  | { status: 'ok'; characters: BookCharacter[]; relation: RelationInput }
  | { status: 'failed'; message: string }
