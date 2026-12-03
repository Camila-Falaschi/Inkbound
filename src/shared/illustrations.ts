import type { Language } from './book'

// Ilustrações do livro, usadas pelos dois lados (etapa D8; ver a migração 018).
//
// Uma ilustração é uma imagem do livro (a mesma nos dois idiomas), colocada depois de um
// capítulo ou cena, ou no começo do livro, mostrada de um dos três jeitos do design. A
// legenda é uma por idioma, como o texto.

export type IllustrationDisplay = 'full' | 'centered' | 'caption'

export const ILLUSTRATION_DISPLAYS: readonly IllustrationDisplay[] = ['full', 'centered', 'caption']

/** Uma ilustração, como a tela recebe (com a miniatura, não a imagem inteira). */
export interface Illustration {
  id: string
  /** Pode estar vazio (a tela mostra "Sem nome"). */
  name: string
  display: IllustrationDisplay
  /** Depois de qual capítulo ou cena; null = no começo do livro. */
  afterId: string | null
  /** A ordem entre as que ficam no mesmo lugar. */
  position: number
  /** A legenda de cada idioma do livro ('' = sem legenda). */
  captions: Partial<Record<Language, string>>
  /** A miniatura, pronta para a tela ("data:image/jpeg;base64,..."). */
  thumb: string
  /** O tamanho da imagem guardada (já reduzida), em px. */
  width: number
  height: number
  createdAt: string
  updatedAt: string
}

/** O que o painel manda para salvar. */
export interface IllustrationInput {
  name: string
  display: IllustrationDisplay
  afterId: string | null
  captions: Partial<Record<Language, string>>
}

/** O nome para mostrar: "Sem nome" enquanto ela não escreveu um. */
export function illustrationName(illustration: { name: string }): string {
  return illustration.name.trim() || 'Sem nome'
}

export type IllustrationListResult = { status: 'ok'; illustrations: Illustration[] } | { status: 'failed'; message: string }

export type SaveIllustrationResult = { status: 'saved'; illustration: Illustration } | { status: 'failed'; message: string }

/** Resposta ao excluir. deletedAt: a data da exclusão, para o Desfazer. */
export type TrashIllustrationResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

export type RestoreIllustrationResult = { status: 'restored' } | { status: 'failed'; message: string }

export type ReorderIllustrationsResult = { status: 'ok'; illustrations: Illustration[] } | { status: 'failed'; message: string }

/** A imagem inteira de uma ilustração (para o manuscrito), pronta para a tela. */
export type IllustrationImageResult = { status: 'ok'; dataUrl: string } | { status: 'failed'; message: string }

/**
 * As ilustrações de um lugar (null = o começo do livro), na ordem em que aparecem:
 * pela posição e, no empate, pela criação. Serve ao manuscrito e ao Markdown (D8b).
 */
export function illustrationsAt<T extends Pick<Illustration, 'afterId' | 'position' | 'createdAt'>>(
  illustrations: T[],
  afterId: string | null
): T[] {
  return illustrations
    .filter((illustration) => illustration.afterId === afterId)
    .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
}
