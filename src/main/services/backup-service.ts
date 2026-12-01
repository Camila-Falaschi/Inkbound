import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, parse, resolve, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { BackupReport } from '../../shared/backup'
import { LANGUAGE_NAMES } from '../../shared/labels'
import { getBook } from '../repositories/book-repo'
import { BOOK_FILE_NAME, openBookFile } from '../storage/book-file'
import { StorageError } from '../storage/errors'
import { LIBRARY_DIR_NAME, LIBRARY_FILE_NAME, openLibraryFile } from '../storage/library-file'
import { bookFolderName } from './library-service'
import {
  exportBookMarkdown,
  exportBrainstormMarkdown,
  exportCharactersMarkdown,
  exportNotesMarkdown,
  exportPlacesMarkdown,
  exportTimelineMarkdown,
  exportSeedStoriesMarkdown,
  type StoryMarkdown
} from './markdown-export'

// Backup manual da biblioteca inteira para uma pasta escolhida (o HD externo).
// Cada backup é uma pasta nova, com data:
//
//   E:\Backups Inkbound\
//     Inkbound 2026-10-03 16h45\
//       LEIA-ME.txt         ← como restaurar, em português
//       backup.json         ← o que foi copiado
//       Livros\               ← para restaurar no Inkbound
//         O Último Dragão\
//           livro.inkbound
//           .seguranca\...
//         .biblioteca\        ← Story Seeds e Commonplace (biblioteca.inkbound + .seguranca)
//       Markdown\             ← para ler em qualquer programa, sem o Inkbound
//         O Último Dragão (Português).md
//         O Último Dragão (English).md
//         Contos\             ← os contos das Story Seeds (só os que têm texto)
//           O Faroleiro.md
//
// Cuidados:
// - O backup é montado em "... (incompleto)" e só ganha o nome final no fim.
//   Se o HD for desconectado no meio, nunca sobra algo que PAREÇA completo.
// - Cada livro é copiado com VACUUM INTO (cópia consistente) e depois aberto
//   e conferido no destino.
// - Livro danificado é copiado como está: o backup nunca deixa nada para trás.
// - A lixeira (.lixeira) fica de fora: é temporária, e um livro excluído
//   já estava nos backups anteriores.
// - O Markdown é um extra: se ele falhar, o backup segue (e o relatório avisa).
//   O que vale para restaurar é o livro.inkbound.

interface ManifestBook {
  folderName: string
  title: string | null
  status: 'ok' | 'copied-as-is'
  /** Arquivos .md gerados para este livro (vazio se o livro está danificado ou o Markdown falhou). */
  markdown: string[]
  /** Por que o Markdown não foi gerado, quando falhou. */
  markdownError?: string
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
    const markdownDir = join(partialPath, 'Markdown')
    mkdirSync(markdownDir)

    const books: ManifestBook[] = []
    if (existsSync(libraryDir)) {
      for (const item of readdirSync(libraryDir, { withFileTypes: true })) {
        // Só pastas de livro; pastas que começam com "." (como .lixeira) ficam de fora.
        if (!item.isDirectory() || item.name.startsWith('.')) continue
        if (!existsSync(join(libraryDir, item.name, BOOK_FILE_NAME))) continue
        books.push(backupBook(join(libraryDir, item.name), join(booksDir, item.name), markdownDir, item.name))
      }
    }

    // O banco da biblioteca (Story Seeds e Commonplace), se já existir.
    const library = existsSync(join(libraryDir, LIBRARY_DIR_NAME, LIBRARY_FILE_NAME))
      ? backupLibraryData(libraryDir, booksDir)
      : 'none'

    // Os contos das Story Seeds em Markdown, lidos da cópia que acabou de ser
    // conferida (como os livros: o Markdown é do mesmo momento da cópia).
    const stories =
      library === 'ok'
        ? writeStoriesMarkdown(join(booksDir, LIBRARY_DIR_NAME, LIBRARY_FILE_NAME), markdownDir)
        : { files: [] }

    writeFileSync(
      join(partialPath, 'backup.json'),
      JSON.stringify(
        {
          app: 'Inkbound',
          createdAt: now.toISOString(),
          library: libraryDir,
          books,
          libraryData: library,
          stories: stories.files,
          ...(stories.error ? { storiesError: stories.error } : {})
        },
        null,
        2
      ),
      'utf8'
    )
    writeFileSync(join(partialPath, 'LEIA-ME.txt'), readme(libraryDir), 'utf8')

    // Tudo copiado e conferido: agora sim o backup ganha o nome definitivo.
    renameSync(partialPath, finalPath)

    return {
      folderName,
      path: finalPath,
      books: books.length,
      copiedAsIs: [
        ...books.filter((book) => book.status === 'copied-as-is').map((book) => book.folderName),
        ...(library === 'copied-as-is' ? [LIBRARY_DATA_NAME] : [])
      ],
      markdownFailed: [
        ...books.filter((book) => book.markdownError).map((book) => book.folderName),
        ...(stories.error ? [STORIES_NAME] : [])
      ],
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

function backupBook(sourceDir: string, destDir: string, markdownDir: string, folderName: string): ManifestBook {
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
    return { folderName, title: null, status: 'copied-as-is', markdown: [] }
  }

  let title: string | null
  // Cada arquivo: o que vai entre parênteses no nome ("Português", "Brainstorm") e o conteúdo.
  let markdown: { files: { label: string; content: string }[] } | { error: string }
  try {
    db.prepare('VACUUM INTO ?').run(destFile)
    const book = getBook(db)
    title = book?.title ?? null
    // O Markdown sai do mesmo livro aberto, no mesmo momento da cópia.
    try {
      if (!book) throw new Error('o arquivo não tem as informações do livro')
      const files = exportBookMarkdown(db, book).map(({ language, markdown: content }) => ({
        label: LANGUAGE_NAMES[language],
        content
      }))
      const brainstorm = exportBrainstormMarkdown(db, book)
      if (brainstorm) files.push({ label: 'Brainstorm', content: brainstorm })
      const characters = exportCharactersMarkdown(db, book)
      if (characters) files.push({ label: 'Personagens', content: characters })
      const timeline = exportTimelineMarkdown(db, book)
      if (timeline) files.push({ label: 'Linha do tempo', content: timeline })
      const places = exportPlacesMarkdown(db, book)
      if (places) files.push({ label: 'Lugares', content: places })
      const notes = exportNotesMarkdown(db, book)
      if (notes) files.push({ label: 'Notas', content: notes })
      markdown = { files }
    } catch (error) {
      markdown = { error: String(error) }
    }
  } finally {
    db.close()
  }

  // 3. Confere a cópia: abre, verifica a integridade e compara o título.
  if (!copyIsGood(destFile, title)) {
    throw new Error(`A cópia de "${folderName}" não passou na conferência.`)
  }

  // 4. Grava os arquivos .md: "O Último Dragão (Português).md", "O Último Dragão (Brainstorm).md".
  if ('error' in markdown) {
    console.error(`[inkbound] Markdown de "${folderName}" não foi gerado:`, markdown.error)
    return { folderName, title, status: 'ok', markdown: [], markdownError: markdown.error }
  }
  const written: string[] = []
  try {
    for (const { label, content } of markdown.files) {
      const fileName = `${folderName} (${label}).md`
      writeFileSync(join(markdownDir, fileName), content, 'utf8')
      written.push(fileName)
    }
  } catch (error) {
    console.error(`[inkbound] Markdown de "${folderName}" não foi gravado:`, error)
    return { folderName, title, status: 'ok', markdown: written, markdownError: String(error) }
  }
  return { folderName, title, status: 'ok', markdown: written }
}

function copyIsGood(copyPath: string, expectedTitle: string | null): boolean {
  // As cópias feitas com VACUUM INTO não usam WAL: abrir só para leitura não deixa arquivos extras.
  const db = new DatabaseSync(copyPath, { readOnly: true })
  try {
    return isHealthy(db) && getBook(db)?.title === expectedTitle
  } finally {
    db.close()
  }
}

function isHealthy(db: DatabaseSync): boolean {
  const rows = db.prepare('PRAGMA quick_check').all() as { quick_check: string }[]
  return rows.length === 1 && rows[0]?.quick_check === 'ok'
}

/** Nome do banco da biblioteca nos avisos (ex.: "1 danificado copiado como estava"). */
const LIBRARY_DATA_NAME = 'Story Seeds e Commonplace'

/**
 * Copia a pasta .biblioteca (Story Seeds e Commonplace) do mesmo jeito que um livro:
 * as cópias de segurança como estão, o banco com VACUUM INTO, e depois confere.
 * Danificado: copia os arquivos como estão (nada fica para trás).
 */
function backupLibraryData(libraryDir: string, destLibraryDir: string): 'ok' | 'copied-as-is' {
  const sourceDir = join(libraryDir, LIBRARY_DIR_NAME)
  const destDir = join(destLibraryDir, LIBRARY_DIR_NAME)
  const sourceFile = join(sourceDir, LIBRARY_FILE_NAME)
  const destFile = join(destDir, LIBRARY_FILE_NAME)
  const databaseFiles = new Set([sourceFile, `${sourceFile}-wal`, `${sourceFile}-shm`])

  cpSync(sourceDir, destDir, { recursive: true, filter: (path) => !databaseFiles.has(path) })

  let db: DatabaseSync
  try {
    db = openLibraryFile(libraryDir)
  } catch {
    for (const path of databaseFiles) {
      if (existsSync(path)) copyFileSync(path, join(destDir, basename(path)))
    }
    return 'copied-as-is'
  }
  try {
    db.prepare('VACUUM INTO ?').run(destFile)
  } finally {
    db.close()
  }

  const copy = new DatabaseSync(destFile, { readOnly: true })
  try {
    if (!isHealthy(copy)) throw new Error(`A cópia de ${LIBRARY_DATA_NAME} não passou na conferência.`)
  } finally {
    copy.close()
  }
  return 'ok'
}

/** Nome dos contos nos avisos (ex.: "Markdown não gerado para: Contos das Story Seeds"). */
const STORIES_NAME = 'Contos das Story Seeds'

/**
 * Grava os contos com texto em Markdown\Contos\, um arquivo por conto, a partir da
 * cópia do banco da biblioteca. Nomes repetidos ganham "(2)", "(3)"... (no Windows,
 * "O Mar" e "o mar" são o mesmo arquivo). Sem contos com texto, nem cria a pasta.
 * Como o resto do Markdown, é um extra: se falhar, o backup segue e o relatório avisa.
 */
function writeStoriesMarkdown(libraryCopy: string, markdownDir: string): { files: string[]; error?: string } {
  const files: string[] = []
  try {
    // As cópias feitas com VACUUM INTO não usam WAL: abrir só para leitura não deixa arquivos extras.
    const db = new DatabaseSync(libraryCopy, { readOnly: true })
    let stories: StoryMarkdown[]
    try {
      stories = exportSeedStoriesMarkdown(db)
    } finally {
      db.close()
    }
    if (stories.length === 0) return { files }

    const storiesDir = join(markdownDir, 'Contos')
    mkdirSync(storiesDir)
    const used = new Set<string>()
    for (const { name, content } of stories) {
      const base = bookFolderName(name)
      let fileName = `${base}.md`
      for (let attempt = 2; used.has(fileName.toLowerCase()); attempt++) fileName = `${base} (${attempt}).md`
      used.add(fileName.toLowerCase())
      writeFileSync(join(storiesDir, fileName), content, 'utf8')
      files.push(fileName)
    }
    return { files }
  } catch (error) {
    console.error('[inkbound] Markdown dos contos não foi gerado:', error)
    return { files, error: String(error) }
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
    '',
    'Na pasta "Markdown" está o texto de cada livro, um arquivo por idioma',
    '(ex.: "O Último Dragão (Português).md"), mais o Brainstorm, os personagens, a',
    'linha do tempo, os lugares e as notas de cada livro ("(Brainstorm).md",',
    '"(Personagens).md", "(Linha do tempo).md", "(Lugares).md" e "(Notas).md"). Eles',
    'abrem em qualquer programa (Bloco de Notas, Word, Obsidian...), mesmo sem o',
    'Inkbound. Servem para ler; para restaurar no Inkbound, use a pasta "Livros".',
    '',
    'A pasta "Livros\\.biblioteca" guarda as Story Seeds e o Commonplace. Para',
    'restaurar, feche o Inkbound e copie a pasta .biblioteca para a biblioteca.',
    '',
    'Em "Markdown\\Contos" está cada conto das Story Seeds que já tem texto, um',
    'arquivo por conto, também só para ler.',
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
