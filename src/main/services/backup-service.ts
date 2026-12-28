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
  exportLibraryText,
  ILLUSTRATIONS_DIR_NAME,
  LIBRARY_TEXT_FILE_NAME,
  NOTES_FILE_NAME,
  windowsText,
  writeReadableBook
} from './readable-export'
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
import type { PdfFonts } from './pdf-export'

// Backup manual da biblioteca inteira para uma pasta escolhida (o HD externo).
// Cada backup é uma pasta nova, com data:
//
//   E:\Backups Inkbound\
//     Inkbound 2026-10-03 16h45\
//       LEIA PRIMEIRO.txt   ← cada pasta, como ler sem o Inkbound, como restaurar, o formato dos dados
//       backup.json         ← o que foi copiado
//       Para ler\            ← a cópia legível (ver readable-export.ts), lida da cópia conferida
//         O Último Dragão\
//           O Último Dragão (PT).txt, O Último Dragão (EN).txt
//           Notas, personagens e linha do tempo.txt
//           Ilustrações\...
//         Stories Board e Commonplace.txt
//       Dados do Inkbound\   ← para restaurar no Inkbound
//         O Último Dragão\
//           livro.inkbound
//           .seguranca\...
//         .biblioteca\        ← Stories Board e Commonplace (biblioteca.inkbound + .seguranca)
//       Markdown\             ← para ler em qualquer programa, sem o Inkbound
//         O Último Dragão (Português).md
//         O Último Dragão (English).md
//         Contos\             ← os contos do Stories Board (só os que têm texto)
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
// - O Markdown e a cópia legível são extras: se falharem, o backup segue (e o
//   relatório avisa). O que vale para restaurar é o livro.inkbound.

interface ManifestBook {
  folderName: string
  title: string | null
  status: 'ok' | 'copied-as-is'
  /** Arquivos .md gerados para este livro (vazio se o livro está danificado ou o Markdown falhou). */
  markdown: string[]
  /** Por que o Markdown não foi gerado, quando falhou. */
  markdownError?: string
  /** Arquivos da cópia legível, dentro de "Para ler\<livro>" (vazio se o livro está danificado ou ela falhou). */
  readable: string[]
  /** Por que a cópia legível não foi gerada, quando falhou. */
  readableError?: string
}

/** A pasta com a cópia completa, usada para restaurar (antes se chamava "Livros"). */
export const DATA_DIR_NAME = 'Dados do Inkbound'

/** A pasta com a cópia legível: os livros em arquivos comuns. */
export const READABLE_DIR_NAME = 'Para ler'

/** O arquivo de instruções, na raiz de cada backup. */
export const README_FILE_NAME = 'LEIA PRIMEIRO.txt'

/**
 * Faz o backup e devolve o relatório. Lança StorageError("unavailable") se a pasta não
 * estiver acessível. "fonts": a fonte embutida nos PDFs da cópia legível. Assíncrono por
 * causa dos PDFs (o pdfkit entrega o arquivo aos pedaços).
 */
export async function createBackup(
  libraryDir: string,
  backupDir: string,
  fonts: PdfFonts,
  now = new Date(),
  /** O nome do autor das Configurações, para as cópias para ler (ajuste 5). */
  author = ''
): Promise<BackupReport> {
  if (!existsSync(backupDir)) {
    throw new StorageError(
      'unavailable',
      `A pasta de backup não está acessível (${backupDir}). O HD externo está conectado?`
    )
  }

  const { folderName, finalPath } = pickNewFolder(backupDir, `Inkbound ${localStamp(now)}`)
  const partialPath = `${finalPath} (incompleto)`
  mkdirSync(partialPath)

  try {
    const booksDir = join(partialPath, DATA_DIR_NAME)
    mkdirSync(booksDir)
    const readableDir = join(partialPath, READABLE_DIR_NAME)
    mkdirSync(readableDir)
    const markdownDir = join(partialPath, 'Markdown')
    mkdirSync(markdownDir)

    const books: ManifestBook[] = []
    if (existsSync(libraryDir)) {
      for (const item of readdirSync(libraryDir, { withFileTypes: true })) {
        // Só pastas de livro; pastas que começam com "." (como .lixeira) ficam de fora.
        if (!item.isDirectory() || item.name.startsWith('.')) continue
        if (!existsSync(join(libraryDir, item.name, BOOK_FILE_NAME))) continue
        books.push(
          await backupBook(
            join(libraryDir, item.name),
            join(booksDir, item.name),
            markdownDir,
            readableDir,
            item.name,
            fonts,
            author
          )
        )
      }
    }

    // O banco da biblioteca (Stories Board e Commonplace), se já existir.
    const library = existsSync(join(libraryDir, LIBRARY_DIR_NAME, LIBRARY_FILE_NAME))
      ? backupLibraryData(libraryDir, booksDir)
      : 'none'

    // Os contos do Stories Board em Markdown, lidos da cópia que acabou de ser
    // conferida (como os livros: o Markdown é do mesmo momento da cópia).
    const stories =
      library === 'ok'
        ? writeStoriesMarkdown(join(booksDir, LIBRARY_DIR_NAME, LIBRARY_FILE_NAME), markdownDir)
        : { files: [] }
    // E o Stories Board e o Commonplace em texto simples, para ler (também da cópia).
    const libraryText =
      library === 'ok' ? writeLibraryText(join(booksDir, LIBRARY_DIR_NAME, LIBRARY_FILE_NAME), readableDir) : {}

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
          ...(stories.error ? { storiesError: stories.error } : {}),
          ...(libraryText.error ? { libraryTextError: libraryText.error } : {})
        },
        null,
        2
      ),
      'utf8'
    )
    writeFileSync(join(partialPath, README_FILE_NAME), windowsText(readme(libraryDir, now)), 'utf8')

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
      readableFailed: [
        ...books.filter((book) => book.readableError).map((book) => book.folderName),
        ...(libraryText.error ? [LIBRARY_DATA_NAME] : [])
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

async function backupBook(
  sourceDir: string,
  destDir: string,
  markdownDir: string,
  readableDir: string,
  folderName: string,
  fonts: PdfFonts,
  author: string
): Promise<ManifestBook> {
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
    return { folderName, title: null, status: 'copied-as-is', markdown: [], readable: [] }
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
      const files = exportBookMarkdown(db, { ...book, author }).map(({ language, markdown: content }) => ({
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

  // 4. A cópia legível, lida da cópia que acabou de ser conferida: é o texto do backup.
  const readable = await writeReadableFromCopy(destFile, readableDir, folderName, fonts, author)

  // 5. Grava os arquivos .md: "O Último Dragão (Português).md", "O Último Dragão (Brainstorm).md".
  if ('error' in markdown) {
    console.error(`[inkbound] Markdown de "${folderName}" não foi gerado:`, markdown.error)
    return { folderName, title, status: 'ok', markdown: [], markdownError: markdown.error, ...readable }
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
    return { folderName, title, status: 'ok', markdown: written, markdownError: String(error), ...readable }
  }
  return { folderName, title, status: 'ok', markdown: written, ...readable }
}

/**
 * Grava a cópia legível de um livro (Para ler\<livro>\) a partir da cópia conferida.
 * Como o Markdown, é um extra: se falhar, o backup segue e o relatório avisa.
 */
async function writeReadableFromCopy(
  copyFile: string,
  readableDir: string,
  folderName: string,
  fonts: PdfFonts,
  author: string
): Promise<Pick<ManifestBook, 'readable' | 'readableError'>> {
  try {
    // As cópias feitas com VACUUM INTO não usam WAL: abrir só para leitura não deixa arquivos extras.
    const db = new DatabaseSync(copyFile, { readOnly: true })
    try {
      const book = getBook(db)
      if (!book) throw new Error('o arquivo não tem as informações do livro')
      // "await" aqui dentro: o banco só fecha (no finally) depois dos PDFs prontos.
      return {
        readable: await writeReadableBook(db, { ...book, author }, folderName, join(readableDir, folderName), fonts)
      }
    } finally {
      db.close()
    }
  } catch (error) {
    console.error(`[inkbound] Cópia legível de "${folderName}" não foi gerada:`, error)
    return { readable: [], readableError: String(error) }
  }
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
const LIBRARY_DATA_NAME = 'Stories Board e Commonplace'

/**
 * Copia a pasta .biblioteca (Stories Board e Commonplace) do mesmo jeito que um livro:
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

/** Nome dos contos nos avisos (ex.: "Markdown não gerado para: Contos do Stories Board"). */
const STORIES_NAME = 'Contos do Stories Board'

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

/**
 * Grava "Para ler\Stories Board e Commonplace.txt" a partir da cópia do banco da
 * biblioteca. Também é um extra: se falhar, o backup segue e o relatório avisa.
 */
function writeLibraryText(libraryCopy: string, readableDir: string): { error?: string } {
  try {
    const db = new DatabaseSync(libraryCopy, { readOnly: true })
    try {
      writeFileSync(join(readableDir, LIBRARY_TEXT_FILE_NAME), windowsText(exportLibraryText(db)), 'utf8')
    } finally {
      db.close()
    }
    return {}
  } catch (error) {
    console.error('[inkbound] Stories Board e Commonplace em texto não foram gerados:', error)
    return { error: String(error) }
  }
}

// "Inkbound 2026-10-03 16h45"; se já existir (dois backups no mesmo minuto), "(2)", "(3)"...
// Também usada pela cópia para ler (readable-copy-service.ts).
export function pickNewFolder(parentDir: string, baseName: string): { folderName: string; finalPath: string } {
  for (let attempt = 1; ; attempt++) {
    const folderName = attempt === 1 ? baseName : `${baseName} (${attempt})`
    const finalPath = join(parentDir, folderName)
    if (!existsSync(finalPath) && !existsSync(`${finalPath} (incompleto)`)) return { folderName, finalPath }
  }
}

// Data e hora do computador, fáceis de ler no Explorer e em ordem alfabética = cronológica.
export function localStamp(date: Date): string {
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

/**
 * O "LEIA PRIMEIRO.txt": em palavras simples, o que é cada pasta, como ler os livros
 * sem o Inkbound, como restaurar e como são os arquivos de dados (formato aberto).
 * Linhas curtas, para caber na janela do Bloco de Notas.
 */
function readme(libraryDir: string, now: Date): string {
  const madeAt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' }).format(now)
  return [
    'LEIA PRIMEIRO — backup do Inkbound',
    `Feito em ${madeAt}.`,
    '',
    'Este backup tem tudo o que estava no Inkbound: os livros em todos os idiomas, com',
    'personagens, linha do tempo, lugares, notas, comentários, ilustrações e o',
    'histórico de versões, e também o Stories Board e o Commonplace.',
    '',
    'Mesmo que o Inkbound nunca mais abra, as suas histórias continuam aqui, em',
    'arquivos comuns.',
    '',
    '',
    'O QUE TEM EM CADA PASTA',
    '',
    `"${READABLE_DIR_NAME}"`,
    '  Os livros em arquivos comuns, para ler sem o Inkbound. Uma pasta por livro:',
    '  - "<livro> (PT).pdf" e "<livro> (EN).pdf": o livro de cada idioma montado',
    '    como livro, com as ilustrações, pronto para ler ou imprimir (tamanho A5).',
    '    Abrem no navegador ou em qualquer leitor de PDF.',
    '  - "<livro> (PT).txt" e "<livro> (EN).txt": o mesmo texto, sem formatação.',
    '    Abrem no Bloco de Notas ou em qualquer editor de texto.',
    '  - "Sinopse (PT).txt": a sinopse de cada idioma (quando o livro tem).',
    `  - "${NOTES_FILE_NAME}": os personagens, a linha`,
    '    do tempo, os lugares, as notas e o Brainstorm do livro (quando ele tem).',
    `  - "${ILLUSTRATIONS_DIR_NAME}": as imagens das ilustrações do livro.`,
    `  E "${LIBRARY_TEXT_FILE_NAME}": as ideias do quadro (com os`,
    '  contos já começados) e os fragmentos do Commonplace.',
    '',
    '"Markdown"',
    '  O mesmo texto em Markdown, com o negrito e o itálico marcados. Abre no Bloco',
    '  de Notas, no Word, no Obsidian... Em "Markdown\\Contos", os contos do quadro.',
    '',
    `"${DATA_DIR_NAME}"`,
    '  A cópia completa, usada para restaurar no Inkbound. Uma pasta por livro, com',
    '  o arquivo livro.inkbound e, em ".seguranca", as cópias automáticas mais',
    '  recentes dele. A pasta ".biblioteca" guarda o Stories Board e o Commonplace.',
    '',
    '"backup.json"',
    '  A lista do que foi copiado, para conferência.',
    '',
    '',
    'COMO RESTAURAR NO INKBOUND',
    '',
    '1. Feche o Inkbound.',
    `2. Copie a pasta do livro, que está em "${DATA_DIR_NAME}", para a biblioteca:`,
    `   ${libraryDir}`,
    '   Para o Stories Board e o Commonplace, copie a pasta ".biblioteca".',
    '3. Abra o Inkbound.',
    '',
    '',
    'O FORMATO DOS DADOS',
    '',
    'Os arquivos .inkbound são bancos de dados SQLite 3, um formato aberto, gratuito',
    'e documentado (https://sqlite.org). Nada é criptografado. Qualquer programa que',
    'leia SQLite abre esses arquivos (por exemplo, o DB Browser for SQLite).',
    'As datas estão no formato ISO 8601, em UTC ("2026-12-08T17:30:00.000Z").',
    '',
    'livro.inkbound (um livro):',
    '- book: título, autor, gênero, idiomas, cor e enfeites da capa.',
    '- book_synopsis: a sinopse do livro, uma por idioma, em texto simples.',
    '- cover_image: a imagem da capa (side = "front") e a da contracapa ("back").',
    '- manuscript_item: as partes, os capítulos e as cenas. parent_id diz dentro de',
    '  quê cada um está; position, a ordem; deleted_at preenchido = na lixeira.',
    '- item_text: o título e o texto de cada parte, capítulo e cena, um por idioma',
    '  (language "pt-BR", "en-US" ou "it-IT"). O texto (body) está em JSON, no formato do',
    '  editor (ProseMirror): um "doc" com parágrafos ("paragraph"); dentro deles,',
    '  trechos de texto ("text") com marcas ("bold" = negrito, "italic" = itálico,',
    '  "underline" = sublinhado) e quebras de linha ("hardBreak"). Entre os',
    '  parágrafos pode haver a linha que separa ideias ("horizontalRule").',
    '- text_version: o histórico de versões de cada texto, no mesmo formato.',
    '- brainstorm: o Brainstorm do livro, no mesmo formato.',
    '- comment: os comentários (o trecho comentado fica marcado no texto).',
    '- character, character_field, character_alias, character_relation: os',
    '  personagens (portrait = a imagem do retrato).',
    '- timeline_event, event_character, event_chapter, event_place,',
    '  timeline_settings: a linha do tempo.',
    '- place, place_field: os lugares.',
    '- note, note_chapter, note_character, note_event, note_place: as notas.',
    '- illustration (image = a imagem; image_type = o tipo, como "image/jpeg") e',
    '  illustration_caption: as ilustrações e as legendas.',
    '- grammar_exception: o que o corretor não deve marcar.',
    '',
    '.biblioteca\\biblioteca.inkbound (o Stories Board e o Commonplace):',
    '- seed: as quests do quadro (number = o Nº da quest, title, premise = a ideia,',
    '  inspiration = o que deu a ideia, uma por linha, size = o tamanho; created_at =',
    '  o dia em que foi pregada, a data da etiqueta); seed_fragment: os fragmentos',
    '  anexados; seed_story: o conto de cada uma, no formato do editor.',
    '- fragment: os fragmentos do Commonplace (kind = phrase, quote, word ou music;',
    '  title = o título, opcional; source = de quem é a citação; meaning = o que a',
    '  palavra quer dizer); tag: as tags; fragment_tag: as tags de cada fragmento.',
    '- mood, seed_mood e fragment_mood (os humores): guardados de antes; o app não',
    '  usa mais desde dezembro de 2026.',
    '- grammar_exception: o que o corretor não deve marcar nas quests e nos fragmentos.',
    '- writing_day: os dias em que houve escrita (day = "2026-12-08"), para a',
    '  semana do Início.',
    ''
  ].join('\n')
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

  if (isInsideLibrary(backup, libraryDir)) {
    return { status: 'invalid', message: 'A pasta de backup não pode ficar dentro da biblioteca de livros.' }
  }

  if (isInsideOneDrive(backup, env)) {
    return {
      status: 'invalid',
      message: 'Essa pasta é sincronizada com o OneDrive: o backup iria para a nuvem. Escolha outra (de preferência no HD externo).'
    }
  }

  return { status: 'ok', sameDiskAsLibrary: parse(backup).root === parse(normalize(libraryDir)).root }
}

/** A pasta fica dentro da biblioteca de livros (ou é ela mesma)? */
export function isInsideLibrary(dir: string, libraryDir: string): boolean {
  return isInside(normalize(dir), normalize(libraryDir))
}

/** A pasta é sincronizada com o OneDrive (o que for gravado nela vai para a nuvem)? */
export function isInsideOneDrive(dir: string, env: Record<string, string | undefined> = process.env): boolean {
  // O Windows informa as pastas do OneDrive nestas variáveis de ambiente.
  return ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial'].some((name) => {
    const oneDrive = env[name]
    return oneDrive !== undefined && oneDrive !== '' && isInside(normalize(dir), normalize(oneDrive))
  })
}

// Caminho absoluto e em minúsculas: no Windows, "D:\Livros" e "d:\livros" são a mesma pasta.
function normalize(path: string): string {
  return resolve(path).toLowerCase()
}

function isInside(path: string, folder: string): boolean {
  return path === folder || path.startsWith(folder.endsWith(sep) ? folder : folder + sep)
}
