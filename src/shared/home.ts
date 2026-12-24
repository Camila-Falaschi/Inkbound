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
  /** O lembrete de backup (AJ13). null: nada a lembrar hoje. */
  backupReminder: BackupReminder | null
}

/**
 * O lembrete de backup do Início: o último backup tem 7 dias ou mais e ela escreveu
 * depois dele, ou nunca houve backup. "Agora não" esconde até o dia seguinte.
 */
export interface BackupReminder {
  /** Há quantos dias de calendário foi o último backup. null: nunca houve backup. */
  daysSince: number | null
}

/** Uma semana passada da constelação (ajuste 31). */
export interface PastWeek {
  /** Os 7 dias, do mais antigo ao mais novo. */
  week: WritingDay[]
  /** Se há algum dia escrito antes desta semana (a seta de voltar). */
  hasEarlier: boolean
}

export type PastWeekResult = ({ status: 'ok' } & PastWeek) | { status: 'failed'; message: string }

export type HomeResult = ({ status: 'ok' } & HomeData) | { status: 'failed'; message: string }
