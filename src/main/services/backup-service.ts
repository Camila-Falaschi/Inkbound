import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, parse, resolve, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { BackupReport } from '../../shared/backup'
import { getBook } from '../repositories/book-repo'
import { BOOK_FILE_NAME, openBookFile } from '../storage/book-file'
import { StorageError } from '../storage/errors'

// Backup manual da biblioteca inteira para uma pasta escolhida (o HD externo).
// Cada backup é uma pasta nova, com data:
//
//   E:\Backups Inkbound\
//     Inkbound 2026-10-03 16h45\
//       LEIA-ME.txt         ← como restaurar, em português
//       backup.json         ← o que foi copiado
//       Livros\
//         O Último Dragão\
//           livro.inkbound
//           .seguranca\...
//
// Cuidados:
// - O backup é montado em "... (incompleto)" e só ganha o nome final no fim.
//   Se o HD for desconectado no meio, nunca sobra algo que PAREÇA completo.
// - Cada livro é copiado com VACUUM INTO (cópia consistente) e depois aberto
//   e conferido no destino.
// - Livro danificado é copiado como está: o backup nunca deixa nada para trás.
// - A lixeira (.lixeira) fica de fora: é temporária, e um livro excluído
//   já estava nos backups anteriores.

interface ManifestBook {
  folderName: string
  title: string | null
  status: 'ok' | 'copied-as-is'
}

/** Faz o backup e devolve o relatório. Lança StorageError("unavailable") se a pasta não estiver acessível. */
export function createBackup(libraryDir: string, backupDir: string, now = new Date()): BackupReport {
  if (!existsSync(backupDir)) {
    throw new StorageError(
      'unavailable',
      `A pasta de backup não está acessível (${backupDir}). O HD externo está conectado?`
    )
  }

  const { folderName, finalPath } = pickBackupFolder(backupDir, `Inkbound ${localStamp(now)}`)
  const partialPath = `${finalPath} (incompleto)`
  mkdirSync(partialPath)

  try {
    const booksDir = join(partialPath, 'Livros')
    mkdirSync(booksDir)

    const books: ManifestBook[] = []
    if (existsSync(libraryDir)) {
      for (const item of readdirSync(libraryDir, { withFileTypes: true })) {
        // Só pastas de livro; pastas que começam com "." (como .lixeira) ficam de fora.
        if (!item.isDirectory() || item.name.startsWith('.')) continue
        if (!existsSync(join(libraryDir, item.name, BOOK_FILE_NAME))) continue
        books.push(backupBook(join(libraryDir, item.name), join(booksDir, item.name), item.name))
      }
    }

    writeFileSync(
      join(partialPath, 'backup.json'),
      JSON.stringify({ app: 'Inkbound', createdAt: now.toISOString(), library: libraryDir, books }, null, 2),
      'utf8'
    )
    writeFileSync(join(partialPath, 'LEIA-ME.txt'), readme(libraryDir), 'utf8')

    // Tudo copiado e conferido: agora sim o backup ganha o nome definitivo.
    renameSync(partialPath, finalPath)

    return {
      folderName,
      path: finalPath,
      books: books.length,
      copiedAsIs: books.filter((book) => book.status === 'copied-as-is').map((book) => book.folderName),
      bytes: folderSize(finalPath),
      createdAt: now.toISOString()
    }
  } catch (error) {
    // Não deixa um backup pela metade. Se nem apagar der (HD desconectado), segue.
    try {
      rmSync(partialPath, { recursive: true, force: true })
    } catch {
      // ignora: o erro que importa é o original
    }
    throw error
  }
}

function backupBook(sourceDir: string, destDir: string, folderName: string): ManifestBook {
  const sourceFile = join(sourceDir, BOOK_FILE_NAME)
  const destFile = join(destDir, BOOK_FILE_NAME)
  const databaseFiles = new Set([sourceFile, `${sourceFile}-wal`, `${sourceFile}-shm`])

  // 1. Tudo da pasta do livro, menos o banco: cópias de segurança e, no futuro, imagens.
  cpSync(sourceDir, destDir, { recursive: true, filter: (path) => !databaseFiles.has(path) })

  // 2. O banco, com uma cópia consistente.
  let db: DatabaseSync
  try {
    db = openBookFile(sourceFile)
  } catch {
    // Livro danificado: copia os arquivos como estão. Talvez dê para recuperar depois.
    for (const path of databaseFiles) {
      if (existsSync(path)) copyFileSync(path, join(destDir, basename(path)))
    }
    return { folderName, title: null, status: 'copied-as-is' }
  }

  let title: string | null
  try {
    db.prepare('VACUUM INTO ?').run(destFile)
    title = getBook(db)?.title ?? null
  } finally {
    db.close()
  }

  // 3. Confere a cópia: abre, verifica a integridade e compara o título.
  if (!copyIsGood(destFile, title)) {
    throw new Error(`A cópia de "${folderName}" não passou na conferência.`)
  }
  return { folderName, title, status: 'ok' }
}

function copyIsGood(copyPath: string, expectedTitle: string | null): boolean {
  // As cópias feitas com VACUUM INTO não usam WAL: abrir só para leitura não deixa arquivos extras.
  const db = new DatabaseSync(copyPath, { readOnly: true })
  try {
    const rows = db.prepare('PRAGMA quick_check').all() as { quick_check: string }[]
    const healthy = rows.length === 1 && rows[0]?.quick_check === 'ok'
    return healthy && getBook(db)?.title === expectedTitle
  } finally {
    db.close()
  }
}

// "Inkbound 2026-10-03 16h45"; se já existir (dois backups no mesmo minuto), "(2)", "(3)"...
function pickBackupFolder(backupDir: string, baseName: string): { folderName: string; finalPath: string } {
  for (let attempt = 1; ; attempt++) {
    const folderName = attempt === 1 ? baseName : `${baseName} (${attempt})`
    const finalPath = join(backupDir, folderName)
    if (!existsSync(finalPath) && !existsSync(`${finalPath} (incompleto)`)) return { folderName, finalPath }
  }
}

// Data e hora do computador, fáceis de ler no Explorer e em ordem alfabética = cronológica.
function localStamp(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}h${two(date.getMinutes())}`
}

function folderSize(path: string): number {
  let total = 0
  for (const item of readdirSync(path, { withFileTypes: true })) {
    const itemPath = join(path, item.name)
    total += item.isDirectory() ? folderSize(itemPath) : statSync(itemPath).size
  }
  return total
}

function readme(libraryDir: string): string {
  return [
    'Backup do Inkbound',
    '',
    'Para restaurar um livro:',
    '1. Feche o Inkbound.',
    `2. Copie a pasta do livro, que está em "Livros", para a biblioteca (${libraryDir}).`,
    '3. Abra o Inkbound.',
    '',
    'Cada livro é uma pasta com o arquivo livro.inkbound (um banco SQLite) e,',
    'em .seguranca, as cópias automáticas mais recentes daquele livro.',
    ''
  ].join('\r\n')
}

// ---------------------------------------------------------------------------
// Conferir a pasta escolhida
// ---------------------------------------------------------------------------

export type BackupDirCheck = { status: 'ok'; sameDiskAsLibrary: boolean } | { status: 'invalid'; message: string }

/**
 * A pasta escolhida serve para backup?
 * - Não pode ficar dentro da biblioteca (o backup não estaria fora de lugar nenhum).
 * - Não pode ser sincronizada com o OneDrive (o livro iria para a nuvem).
 * - Pode ficar no mesmo disco dos livros, mas a tela avisa: aí não protege contra o disco falhar.
 */
export function checkBackupDir(
  backupDir: string,
  libraryDir: string,
  env: Record<string, string | undefined> = process.env
): BackupDirCheck {
  const backup = normalize(backupDir)

  if (isInside(backup, normalize(libraryDir))) {
    return { status: 'invalid', message: 'A pasta de backup não pode ficar dentro da biblioteca de livros.' }
  }

  // O Windows informa as pastas do OneDrive nestas variáveis de ambiente.
  for (const name of ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial']) {
    const oneDrive = env[name]
    if (oneDrive && isInside(backup, normalize(oneDrive))) {
      return {
        status: 'invalid',
        message: 'Essa pasta é sincronizada com o OneDrive: o backup iria para a nuvem. Escolha outra (de preferência no HD externo).'
      }
    }
  }

  return { status: 'ok', sameDiskAsLibrary: parse(backup).root === parse(normalize(libraryDir)).root }
}

// Caminho absoluto e em minúsculas: no Windows, "D:\Livros" e "d:\livros" são a mesma pasta.
function normalize(path: string): string {
  return resolve(path).toLowerCase()
}

function isInside(path: string, folder: string): boolean {
  return path === folder || path.startsWith(folder.endsWith(sep) ? folder : folder + sep)
}
