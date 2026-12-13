import type { BackupReminder } from '../../shared/home'
import { latestBodySavedAt } from '../repositories/manuscript-repo'
import type { Settings } from '../settings'
import { localDateKey } from './fragment-of-the-day'
import { latestSeedStorySavedAt } from './library-data-service'
import { listBooks, withBook } from './library-service'

// O lembrete de backup do Início (AJ13, combinado com a Camila em 2026-12-13).
// O backup vai para o HD externo, que fica desligado; o app não faz backup sozinho.
// Então o Início lembra quando:
// - o último backup tem 7 dias ou mais E ela escreveu depois dele; ou
// - nunca houve backup.
// "Agora não" esconde o lembrete até o dia seguinte. Fazer o backup tira o motivo.

/** Depois de quantos dias de calendário sem backup o Início lembra. */
export const BACKUP_REMINDER_DAYS = 7

export interface BackupReminderInput {
  /** O último backup que deu certo (ISO 8601), ou null. */
  lastBackupAt: string | null
  /** O dia ("2026-12-13") do "Agora não", ou null. */
  dismissedOn: string | null
  now: Date
  /**
   * Quando ela escreveu por último (ISO 8601), ou null. É uma função porque abre
   * todos os livros: só é chamada quando o backup já está velho.
   */
  lastWritingAt: () => string | null
}

/** A regra, sem disco nem relógio (para os testes). null: nada a lembrar. */
export function backupReminder(input: BackupReminderInput): BackupReminder | null {
  if (input.dismissedOn === localDateKey(input.now)) return null

  const backupTime = input.lastBackupAt ? Date.parse(input.lastBackupAt) : Number.NaN
  // Sem backup (ou com uma data que não dá para ler): lembra sempre.
  if (Number.isNaN(backupTime)) return { daysSince: null }

  const daysSince = calendarDaysBetween(new Date(backupTime), input.now)
  if (daysSince < BACKUP_REMINDER_DAYS) return null

  const writing = input.lastWritingAt()
  const writingTime = writing ? Date.parse(writing) : Number.NaN
  // Nada escrito depois do backup: o backup ainda tem tudo, não há o que lembrar.
  if (Number.isNaN(writingTime) || writingTime <= backupTime) return null
  return { daysSince }
}

/**
 * Quando ela salvou um texto por último, em todos os livros (os Arquivados também, porque
 * o backup leva todos) e nos contos do quadro. Um livro que não abre fica de fora.
 */
export function latestWritingAt(libraryDir: string): string | null {
  const times: string[] = []
  for (const entry of listBooks(libraryDir)) {
    if (entry.status !== 'ok') continue
    try {
      const at = withBook(libraryDir, entry.folderName, (db) => latestBodySavedAt(db))
      if (at) times.push(at)
    } catch {
      // livro que não abre: segue para os outros
    }
  }
  try {
    const story = latestSeedStorySavedAt(libraryDir)
    if (story) times.push(story)
  } catch {
    // o banco da biblioteca não abriu: ficam só os livros
  }
  // O mais recente pela hora, não pelo texto (as datas podem vir com formatos diferentes).
  let latest: string | null = null
  for (const at of times) {
    if (!Number.isNaN(Date.parse(at)) && (latest === null || Date.parse(at) > Date.parse(latest))) latest = at
  }
  return latest
}

/**
 * O lembrete do Início com as configurações e os livros de verdade. Nunca dá erro: um
 * problema aqui não pode impedir o Início de abrir (fica só no log, e o lembrete não aparece).
 */
export function findBackupReminder(
  libraryDir: string,
  settings: Pick<Settings, 'lastBackupAt' | 'backupReminderDismissedOn'>,
  now = new Date()
): BackupReminder | null {
  try {
    return backupReminder({
      lastBackupAt: settings.lastBackupAt,
      dismissedOn: settings.backupReminderDismissedOn,
      now,
      lastWritingAt: () => latestWritingAt(libraryDir)
    })
  } catch (error) {
    console.warn(`[inkbound] não foi possível ver se o backup está velho: ${String(error)}`)
    return null
  }
}

// Dias de calendário no relógio do computador, não blocos de 24 h: um backup de
// segunda às 23h, visto na segunda seguinte à 1h, foi há 7 dias.
function calendarDaysBetween(from: Date, to: Date): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate())
  return Math.round((end.getTime() - start.getTime()) / 86_400_000)
}
