// Definições do livro usadas pelos dois lados (telas e processo principal).

/** Cores da capa tipográfica (tela Novo livro). O nome é o que fica salvo. */
export const COVER_COLORS = ['clay', 'green', 'night', 'ochre', 'paper'] as const
export type CoverColor = (typeof COVER_COLORS)[number]

/** A cor de capa de um livro novo (no formulário e ao promover uma seed a livro). */
export const DEFAULT_COVER_COLOR: CoverColor = 'clay'

/*
 * Os enfeites da capa (ajuste 22), escolhidos livro a livro em Editar informações: o
 * desenho do meio, a moldura, o enfeite de cima e o de baixo. Ela escolheu cada opção em
 * dois provadores (2026-12-20 e 21). O nome é o que fica salvo; o desenho de cada um está
 * em components/coverOrnaments.ts.
 */
export const COVER_ARTS = [
  'bottle',
  'melody',
  'lantern',
  'crown',
  'royal-crown',
  'queen-crown',
  'imperial-crown',
  'tiara',
  'jewel-tiara',
  'laurel-crown',
  'flower-crown',
  'branch-heart',
  'locket',
  'jewel-locket',
  'root-drop',
  'compass',
  'lilies',
  'guide-star',
  'rain',
  'star-shower',
  'constellation',
  'planet',
  'moon',
  'sun',
  'quill',
  'key',
  'none'
] as const
export type CoverArt = (typeof COVER_ARTS)[number]

export const COVER_FRAMES = [
  'double',
  'single',
  'corners',
  'double-diamonds',
  'lace',
  'deco-corners',
  'four-sparkles',
  'beaded-medallion',
  'corner-mandalas',
  'flower-wreath',
  'dahlias',
  'sea',
  'art-deco',
  'sparkles',
  'medallion',
  'none'
] as const
export type CoverFrame = (typeof COVER_FRAMES)[number]

export const COVER_TOPS = ['laurel', 'fillets', 'arabesque', 'sunrise', 'none'] as const
export type CoverTop = (typeof COVER_TOPS)[number]

export const COVER_BOTTOMS = ['star', 'three-stars', 'arabesque', 'garland', 'leaves', 'none'] as const
export type CoverBottom = (typeof COVER_BOTTOMS)[number]

/**
 * Os que saíram da lista de escolha (ajuste 37). Um livro que já usa um deles continua
 * igual, e só nele a opção ainda aparece; por isso os nomes seguem valendo nas listas acima.
 */
export const RETIRED_COVER_OPTIONS: readonly string[] = [
  'quill',
  'key',
  'art-deco',
  'sparkles',
  'medallion',
  'sunrise',
  'leaves'
]

export interface CoverDesign {
  art: CoverArt
  frame: CoverFrame
  top: CoverTop
  bottom: CoverBottom
}

/**
 * A combinação preferida dela: constelação, moldura simples, ramo de louro em cima e
 * estrela embaixo. É a de todo livro novo e a que os livros antigos ganharam (migração 021).
 */
export const DEFAULT_COVER_DESIGN: CoverDesign = {
  art: 'constellation',
  frame: 'single',
  top: 'laurel',
  bottom: 'star'
}

/** Idiomas em que um livro pode ser escrito. */
export const LANGUAGES = ['pt-BR', 'en-US', 'it-IT'] as const
export type Language = (typeof LANGUAGES)[number]

/**
 * O que a pessoa informa ao criar ou editar um livro. O autor não está aqui: desde o
 * ajuste 5 (2026-12-17) ele é um só para todos os livros, nas Configurações. A coluna
 * "author" continua no arquivo do livro, com o nome antigo, mas não é mais lida.
 */
export interface BookInfo {
  title: string
  genre: string
  languages: Language[]
  coverColor: CoverColor
  /** Os enfeites da capa. Ao criar sem eles, o livro fica com DEFAULT_COVER_DESIGN. */
  cover?: CoverDesign
  /**
   * A sinopse (ajuste 26), em cada idioma. Sem ela aqui, ou sem um dos idiomas, a que o
   * livro já tem fica como está; um texto vazio tira a daquele idioma.
   */
  synopsis?: Synopsis
}

/** A sinopse em cada idioma, em texto simples. O idioma que falta não tem sinopse. */
export type Synopsis = Partial<Record<Language, string>>

/**
 * As estantes de Meus livros (V4), na ordem da tela: Em destaque (ajuste 38: os livros em
 * que ela está trabalhando agora), Em andamento, Concluídos e Arquivados.
 */
export const SHELVES = ['featured', 'writing', 'completed', 'archived'] as const
export type Shelf = (typeof SHELVES)[number]

/** Um livro salvo: as informações, a estante e as datas (ISO 8601, UTC). */
export interface Book extends BookInfo {
  /** Um livro salvo sempre tem os enfeites (os antigos ganharam os da migração 021). */
  cover: CoverDesign
  /** As sinopses escritas (também a de um idioma que saiu do livro: ela volta com ele). */
  synopsis: Synopsis
  /** Muda pelo menu do livro na estante, não pelo formulário. */
  shelf: Shelf
  createdAt: string
  updatedAt: string
}

/** Mensagens de erro por campo do formulário (só os campos com problema aparecem). */
export type BookInfoErrors = Partial<Record<keyof BookInfo, string>>

/**
 * Um item da estante. "folderName" identifica o livro dentro da biblioteca.
 * Um livro que não pode ser lido (arquivo danificado, versão mais nova do app...)
 * continua aparecendo, com o motivo, em vez de sumir sem explicação.
 */
export type LibraryEntry =
  /** coverImage: a imagem da capa, se ela subiu uma (data URL do tamanho da tela). */
  | { status: 'ok'; folderName: string; book: Book; coverImage?: string }
  | { status: 'unreadable'; folderName: string; reason: string }

/** Números do livro mostrados na Visão geral. */
export interface BookStats {
  words: number
  chapters: number
  /** Palavras em cada idioma do livro (as duas versões são independentes). */
  wordsByLanguage: { language: Language; words: number }[]
}

/*
 * A imagem de capa e a de contracapa (ajuste 24, item 9). Ela sobe as duas quando o livro
 * está quase pronto; a imagem já vem com o título, então nada é desenhado por cima. A
 * contracapa só existe quando ela sobe a imagem dela.
 */
export const COVER_SIDES = ['front', 'back'] as const
export type CoverSide = (typeof COVER_SIDES)[number]

/** As imagens (data URLs do tamanho da tela); a que falta, ela não subiu. */
export interface CoverImages {
  front?: string
  back?: string
}

/** Resposta ao pedido de pôr (ou trocar) a imagem da capa ou da contracapa. */
export type SetCoverImageResult = { status: 'saved'; images: CoverImages } | { status: 'failed'; message: string }

/** Resposta ao pedido de tirar a imagem. "removedAt" serve para desfazer. */
export type RemoveCoverImageResult =
  | { status: 'removed'; removedAt: string; images: CoverImages }
  | { status: 'failed'; message: string }

/** Resposta ao pedido de desfazer a retirada. */
export type RestoreCoverImageResult = { status: 'restored'; images: CoverImages } | { status: 'failed'; message: string }

/** O que a Visão geral precisa para mostrar um livro. */
export interface BookOverview {
  folderName: string
  book: Book
  stats: BookStats
  /** O nome do autor das Configurações ('' quando não informado). */
  author: string
  /** A imagem da capa e a da contracapa, as que ela subiu. */
  coverImages: CoverImages
}

/** Resposta ao pedido de abrir a Visão geral de um livro. */
export type BookOverviewResult =
  | { status: 'ok'; overview: BookOverview }
  | { status: 'failed'; message: string }

/** Cópias de segurança automáticas de um livro (pasta .seguranca). */
export interface SafetyCopyInfo {
  count: number
  /** Data da cópia mais recente (ISO 8601), ou null se não houver nenhuma. */
  latestAt: string | null
}

export type SafetyCopyInfoResult = { status: 'ok'; info: SafetyCopyInfo } | { status: 'failed'; message: string }

/** Resposta ao pedido de restaurar um livro a partir da cópia de segurança. */
export type RestoreSafetyCopyResult =
  | { status: 'restored'; copyCreatedAt: string }
  | { status: 'failed'; message: string }

/** Resposta ao pedido de listar a biblioteca. */
export type ListBooksResult =
  | { status: 'ok'; entries: LibraryEntry[] }
  | { status: 'failed'; message: string }

/** Resposta ao pedido de salvar as informações de um livro. */
export type UpdateBookResult =
  | { status: 'saved'; book: Book }
  | { status: 'invalid'; errors: BookInfoErrors }
  | { status: 'failed'; message: string }

/** Resposta ao pedido de pôr um livro em outra estante (menu do livro em Meus livros). */
export type MoveBookToShelfResult = { status: 'moved'; book: Book } | { status: 'failed'; message: string }

/** Resposta ao pedido de mover um livro para a lixeira. "trashId" serve para desfazer. */
export type TrashBookResult = { status: 'trashed'; trashId: string } | { status: 'failed'; message: string }

/** Resposta ao pedido de tirar um livro da lixeira. */
export type RestoreBookResult =
  | { status: 'restored'; folderName: string }
  | { status: 'failed'; message: string }

/** Resposta ao pedido de criar um livro. */
export type CreateBookResult =
  | { status: 'created'; book: Book; folderName: string }
  | { status: 'invalid'; errors: BookInfoErrors } // dados do formulário com problema
  | { status: 'failed'; message: string } // não foi possível gravar no disco
