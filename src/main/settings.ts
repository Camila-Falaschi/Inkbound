import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { ACCENTS, type Accent, type Theme } from '../shared/api'

// Configurações do app (não do livro), guardadas num arquivo JSON pequeno:
// %APPDATA%\Inkbound\settings.json (ver index.ts).
//
// Duas regras de segurança:
// 1. Um arquivo faltando ou estragado NUNCA impede o app de abrir: usa os padrões.
// 2. Gravar nunca deixa o arquivo pela metade (ver saveSettings).

export interface Settings {
  theme: Theme
  /** A cor de destaque (D6). */
  accent: Accent
  /** Pasta escolhida para os backups (normalmente no HD externo), ou null. */
  backupDir: string | null
  /** Quando foi o último backup que deu certo (ISO 8601), ou null. */
  lastBackupAt: string | null
  /** A última pasta escolhida no "Salvar uma cópia para ler…" (a janela começa nela), ou null. */
  readableCopyDir: string | null
  /** Fragmento do Commonplace sorteado para a estante, e em que dia; ou null. */
  fragmentOfTheDay: FragmentOfTheDay | null
  /** A quest do dia no Início (sorteada como o fragmento do dia). */
  questOfTheDay: QuestOfTheDay | null
  /** O dia ("2026-12-13") em que ela clicou "Agora não" no lembrete de backup do Início, ou null. */
  backupReminderDismissedOn: string | null
  /**
   * O nome do autor (ajuste 5, 2026-12-17): um só para todos os livros. Aparece na página
   * de cada livro e nas cópias para ler (PDF e Markdown). '' quando não informado.
   */
  authorName: string
}

/** O fragmento do dia: date é o dia do calendário ("2026-10-08"), no relógio do computador. */
export interface FragmentOfTheDay {
  date: string
  fragmentId: string
}

/** A quest do dia: date é o dia do calendário, como no fragmento do dia. */
export interface QuestOfTheDay {
  date: string
  seedId: string
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'light',
  accent: 'navy',
  backupDir: null,
  lastBackupAt: null,
  readableCopyDir: null,
  fragmentOfTheDay: null,
  questOfTheDay: null,
  backupReminderDismissedOn: null,
  authorName: ''
}

export function loadSettings(filePath: string): Settings {
  let text: string
  try {
    text = readFileSync(filePath, 'utf8')
  } catch (error) {
    // Sem arquivo é o normal na primeira vez. Outros erros (arquivo bloqueado,
    // sem permissão) são avisados, mas também não impedem o app de abrir.
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.warn(`[inkbound] não foi possível ler settings.json, usando os padrões: ${String(error)}`)
    }
    return DEFAULT_SETTINGS
  }

  try {
    return parseSettings(JSON.parse(text))
  } catch (error) {
    // JSON ilegível: guarda o arquivo estragado ao lado (para não perder nada
    // sem aviso) e segue com os padrões.
    console.warn(`[inkbound] settings.json ilegível, usando os padrões: ${String(error)}`)
    try {
      renameSync(filePath, `${filePath}.corrompido`)
    } catch {
      // Se nem isso der certo, segue mesmo assim: abrir o app é mais importante.
    }
    return DEFAULT_SETTINGS
  }
}

// Confere campo a campo. Um valor inválido não derruba os outros:
// só aquele campo volta ao padrão.
/**
 * As cores de destaque de antes do design de dezembro viram a nova mais parecida. O
 * verde era a padrão antiga e vira a padrão nova (decidido com a Camila em 2026-12-08).
 */
const OLD_ACCENTS: Record<string, Accent> = { green: 'navy', blue: 'navy', ochre: 'clay' }

function parseAccent(value: unknown): Accent {
  const current = ACCENTS.find((accent) => accent === value)
  if (current) return current
  // Object.hasOwn: só as chaves do próprio objeto ("toString" não conta).
  if (typeof value === 'string' && Object.hasOwn(OLD_ACCENTS, value)) return OLD_ACCENTS[value]!
  return DEFAULT_SETTINGS.accent
}

export function parseSettings(data: unknown): Settings {
  const raw = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>
  return {
    theme: raw['theme'] === 'light' || raw['theme'] === 'dark' ? raw['theme'] : DEFAULT_SETTINGS.theme,
    accent: parseAccent(raw['accent']),
    backupDir: nonEmptyString(raw['backupDir']),
    lastBackupAt: nonEmptyString(raw['lastBackupAt']),
    readableCopyDir: nonEmptyString(raw['readableCopyDir']),
    fragmentOfTheDay: parseOfTheDay(raw['fragmentOfTheDay'], 'fragmentId'),
    questOfTheDay: parseOfTheDay(raw['questOfTheDay'], 'seedId'),
    backupReminderDismissedOn: dayKey(raw['backupReminderDismissedOn']),
    authorName: cleanAuthorName(raw['authorName'])
  }
}

/** O nome do autor pode ter até 200 letras (ninguém precisa de mais). */
export const AUTHOR_NAME_MAX_LENGTH = 200

/** O nome do autor sem os espaços das pontas e no tamanho máximo; outra coisa vira ''. */
export function cleanAuthorName(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, AUTHOR_NAME_MAX_LENGTH).trim() : ''
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/

/** Um dia do calendário no formato "2026-10-08"; outra coisa vira null. */
function dayKey(value: unknown): string | null {
  const day = nonEmptyString(value)
  return day && DAY_KEY.test(day) ? day : null
}

// O fragmento e a quest do dia só valem com uma data no formato "2026-10-08" e um id.
function parseOfTheDay(value: unknown, idKey: 'fragmentId'): FragmentOfTheDay | null
function parseOfTheDay(value: unknown, idKey: 'seedId'): QuestOfTheDay | null
function parseOfTheDay(value: unknown, idKey: 'fragmentId' | 'seedId'): FragmentOfTheDay | QuestOfTheDay | null {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const date = dayKey(raw['date'])
  const id = nonEmptyString(raw[idKey])
  if (!date || !id) return null
  return idKey === 'fragmentId' ? { date, fragmentId: id } : { date, seedId: id }
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

export function saveSettings(filePath: string, settings: Settings): void {
  // Grava primeiro num arquivo temporário e depois troca um pelo outro (rename).
  // A troca é instantânea: se o PC desligar no meio, sobra o arquivo antigo
  // inteiro ou o novo inteiro, nunca um pedaço de cada.
  const tempPath = `${filePath}.tmp`
  writeFileSync(tempPath, JSON.stringify(settings, null, 2), 'utf8')
  renameSync(tempPath, filePath)
}
