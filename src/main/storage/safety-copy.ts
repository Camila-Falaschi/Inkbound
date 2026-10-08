import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { StorageError } from './errors'

// Cópias de segurança automáticas, guardadas na pasta do próprio livro:
//
//   O Último Dragão\
//     livro.inkbound
//     .seguranca\
//       2026-10-03T19-28-20-483Z abertura.inkbound
//       2026-10-04T08-02-11-007Z antes-da-versao-2.inkbound
//
// Elas protegem contra arquivo danificado, bug do app ou atualização que dê errado.
// NÃO protegem contra o HD queimar: para isso existe o backup no HD externo.
//
// A cópia é feita com "VACUUM INTO", do próprio SQLite: gera um arquivo novo,
// consistente (mesmo com o livro aberto) e compacto, num arquivo só.

export const SAFETY_DIR_NAME = '.seguranca'
/** Quantas cópias manter por livro. As mais antigas são apagadas. */
export const KEEP_SAFETY_COPIES = 10

export interface SafetyCopy {
  fileName: string
  path: string
  createdAt: Date
}

/**
 * Cria uma cópia do livro aberto em `db` e apaga as que passarem do limite.
 * "reason" entra no nome do arquivo, para dar para entender depois por que ela existe.
 */
export function createSafetyCopy(db: DatabaseSync, bookFilePath: string, reason: string, now = new Date()): string {
  const safetyDir = join(dirname(bookFilePath), SAFETY_DIR_NAME)
  mkdirSync(safetyDir, { recursive: true })

  // A data no começo do nome faz a ordem alfabética ser a ordem cronológica.
  const stamp = now.toISOString().replace(/[:.]/g, '-')
  const copyPath = join(safetyDir, `${stamp} ${reason}.inkbound`)

  // O caminho vai como parâmetro (?), nunca colado no texto do comando.
  db.prepare('VACUUM INTO ?').run(copyPath)

  pruneSafetyCopies(safetyDir)
  return copyPath
}

/** Cópias de um livro, da mais recente para a mais antiga. */
export function listSafetyCopies(bookFilePath: string): SafetyCopy[] {
  const safetyDir = join(dirname(bookFilePath), SAFETY_DIR_NAME)
  if (!existsSync(safetyDir)) return []

  return readdirSync(safetyDir)
    .filter((name) => name.endsWith('.inkbound'))
    .sort()
    .reverse()
    .map((fileName) => {
      const path = join(safetyDir, fileName)
      return { fileName, path, createdAt: statSync(path).mtime }
    })
}

/**
 * Vale a pena fazer uma cópia ao abrir? Só se o livro mudou desde a última cópia.
 * Sem isso, abrir o livro 10 vezes sem escrever nada faria 10 cópias iguais
 * e empurraria para fora uma cópia antiga que talvez seja a importante.
 */
export function needsSafetyCopy(bookFilePath: string): boolean {
  const latest = listSafetyCopies(bookFilePath)[0]
  if (!latest) return true
  // mtimeMs tem frações de milissegundo: compara com mais precisão que um Date.
  return statSync(bookFilePath).mtimeMs > statSync(latest.path).mtimeMs
}

/**
 * Troca o arquivo do livro pela cópia de segurança mais recente que esteja íntegra.
 * O arquivo danificado não é apagado: vai para .seguranca com o nome "...danificado".
 * Devolve a cópia usada.
 */
export function restoreLatestSafetyCopy(bookFilePath: string, now = new Date()): SafetyCopy {
  const copy = listSafetyCopies(bookFilePath).find((candidate) => isHealthy(candidate.path))
  if (!copy) throw new StorageError('not-found', 'Não há cópia de segurança íntegra deste arquivo.')

  // Guarda o arquivo danificado (e os auxiliares do WAL, se existirem), com o nome
  // dele: "livro.inkbound.danificado" ou "biblioteca.inkbound.danificado".
  // A extensão diferente impede que ele seja confundido com uma cópia ou apagado na limpeza.
  const stamp = now.toISOString().replace(/[:.]/g, '-')
  const damagedBase = join(dirname(copy.path), `${stamp} ${basename(bookFilePath)}.danificado`)
  for (const suffix of ['', '-wal', '-shm']) {
    if (existsSync(bookFilePath + suffix)) renameSync(bookFilePath + suffix, damagedBase + suffix)
  }

  copyFileSync(copy.path, bookFilePath)
  return copy
}

// Abre a cópia só para leitura e confere a integridade. As cópias não usam WAL,
// então abrir só para leitura não deixa arquivos auxiliares para trás.
function isHealthy(copyPath: string): boolean {
  let db: DatabaseSync | undefined
  try {
    db = new DatabaseSync(copyPath, { readOnly: true })
    const rows = db.prepare('PRAGMA quick_check').all() as { quick_check: string }[]
    return rows.length === 1 && rows[0]?.quick_check === 'ok'
  } catch {
    return false
  } finally {
    db?.close()
  }
}

function pruneSafetyCopies(safetyDir: string): void {
  const copies = readdirSync(safetyDir)
    .filter((name) => name.endsWith('.inkbound'))
    .sort()
  // As primeiras da lista (ordem alfabética = cronológica) são as mais antigas.
  for (const old of copies.slice(0, Math.max(0, copies.length - KEEP_SAFETY_COPIES))) {
    rmSync(join(safetyDir, old), { force: true })
  }
}
