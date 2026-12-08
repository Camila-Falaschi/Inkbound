// O Início, a tela que abre o app (design de dezembro: Home.dc.html).

import type { Book, Language } from './book'
import type { Seed, WritingDay } from './library-data'

/**
 * "Continuar escrevendo": a cena com o texto salvo por último (nos livros fora dos
 * Arquivados) e a última frase dela. "Continuar" abre a cena com o cursor no fim.
 */
export interface ContinueWriting {
  folderName: string
  book: Book
  language: Language
  sceneId: string
  /** "Capítulo 4, Cinzas" (e "· Cena 2" quando o capítulo tem mais de uma cena). */
  where: string
  /** A última frase escrita, encurtada se for longa. */
  lastSentence: string
  /** Se ela parou no meio da frase (sem ponto no fim). */
  midSentence: boolean
}

/** O que o Início mostra além da estante e do fragmento do dia (que têm os próprios pedidos). */
export interface HomeData {
  /** Os últimos 7 dias, hoje no fim (a constelação). */
  week: WritingDay[]
  /** null: ainda não há texto escrito em nenhum livro. */
  continueWriting: ContinueWriting | null
  /** A quest do dia: uma ainda não aceita, a mesma o dia todo. null: nenhuma no quadro. */
  quest: Seed | null
}

export type HomeResult = ({ status: 'ok' } & HomeData) | { status: 'failed'; message: string }
