import { existsSync } from 'node:fs'
import { dirname } from 'node:path'
import { BrowserWindow, dialog, ipcMain, shell, type OpenDialogOptions } from 'electron'
import { ACCENTS, type Accent, type Appearance, type Theme } from '../shared/api'
import type { BackupStatus, ChooseBackupDirResult, RunBackupResult, SaveReadableCopyResult } from '../shared/backup'
import type {
  ReorderTimelineResult,
  RestoreTimelineEventResult,
  SaveTimelineEventResult,
  StoryStartResult,
  YearWordResult,
  TimelineListResult,
  TrashTimelineEventResult
} from '../shared/timeline'
import type {
  AppearancesResult,
  CharacterListResult,
  PortraitResult,
  RelationChangeResult,
  RestoreCharacterResult,
  SaveCharacterResult,
  TrashCharacterResult
} from '../shared/characters'
import type { AddGuildNamesResult, ChangeGuildResult, GuildResult, TrashGuildNameResult } from '../shared/guild'
import { webAddress } from '../shared/links'
import type { TextSearchResult } from '../shared/quick-jump'
import type { BookReferencesResult } from '../shared/references'
import type { RestoreRecordResult, TrashedRecordsResult } from '../shared/trash'
import type { NoteListResult, RestoreNoteResult, SaveNoteResult, TrashNoteResult } from '../shared/notes'
import type { PlaceListResult, RestorePlaceResult, SavePlaceResult, TrashPlaceResult } from '../shared/places'
import type {
  BookCommentsResult,
  CommentListResult,
  RestoreCommentResult,
  SaveCommentResult,
  TrashCommentResult
} from '../shared/comments'
import type {
  AddFragmentResult,
  AddSeedResult,
  AddTagResult,
  ChangeTagResult,
  EditFragmentResult,
  EditSeedResult,
  Fragment,
  FragmentListResult,
  FragmentOfTheDayResult,
  LibraryDataResult,
  PromoteSeedResult,
  RestoreFragmentResult,
  RestoreLibraryDataResult,
  RestoreSeedResult,
  Seed,
  SeedListResult,
  TrashFragmentResult,
  TrashSeedResult,
  TrashTagResult
} from '../shared/library-data'
import type { HomeResult, PastWeekResult } from '../shared/home'
import type {
  BookOverviewResult,
  CreateBookResult,
  ListBooksResult,
  MoveBookToShelfResult,
  RemoveCoverImageResult,
  RestoreBookResult,
  RestoreCoverImageResult,
  RestoreSafetyCopyResult,
  SafetyCopyInfoResult,
  SetCoverImageResult,
  TrashBookResult,
  UpdateBookResult
} from '../shared/book'
import type {
  AddItemResult,
  BrainstormResult,
  SaveBrainstormResult,
  SaveSceneTextResult,
  SceneHistoryResult,
  SceneTextResult,
  SceneVersionResult,
  StructureChangeResult,
  StructureResult,
  TrashItemResult,
  TrashListResult,
  TrashSummaryResult
} from '../shared/manuscript'
import {
  createBook,
  getBookOverview,
  getSafetyCopyInfo,
  listBooks,
  moveBookToShelf,
  restoreFromSafetyCopy,
  updateBookInfo
} from './services/library-service'
import { checkBackupDir, createBackup } from './services/backup-service'
import { findBackupReminder } from './services/backup-reminder'
import { checkReadableCopyDir, saveReadableCopy } from './services/readable-copy-service'
import { PDF_FONTS } from './pdf-fonts'
import { bookAppearances } from './services/appearances'
import {
  addBookEvent,
  listBookTimeline,
  reorderBookEvents,
  restoreBookEvent,
  saveBookEvent,
  setBookStoryStart,
  setBookYearWord,
  trashBookEvent
} from './services/timeline-service'
import { getBookBrainstorm, saveBookBrainstorm } from './services/brainstorm-service'
import {
  addBookCharacter,
  setBookPortrait,
  portraitFromDataUrl,
  listBookCharacters,
  relateBookCharacters,
  restoreBookCharacter,
  saveBookCharacter,
  trashBookCharacter,
  unrelateBookCharacters
} from './services/character-service'
import {
  addGuildNames,
  editGuildName,
  readGuild,
  restoreGuildName,
  setGuildFlag,
  setGuildPennant,
  trashGuildName
} from './services/guild-service'
import {
  addBookPlace,
  listBookPlaces,
  restoreBookPlace,
  saveBookPlace,
  trashBookPlace
} from './services/place-service'
import { listBookReferences } from './services/reference-service'
import { searchBookText } from './services/text-search-service'
import { listBookTrashedRecords, restoreBookRecord } from './services/record-trash-service'
import { addBookNote, listBookNotes, restoreBookNote, saveBookNote, trashBookNote } from './services/note-service'
import {
  addBookComment,
  editBookComment,
  listBookComments,
  listBookSceneComments,
  resolveBookComment,
  restoreBookComment,
  trashBookComment
} from './services/comment-service'
import { StructureError } from './services/manuscript-service'
import {
  addBookChapter,
  addBookPart,
  addBookScene,
  getBookSceneHistory,
  getBookSceneText,
  getBookSceneVersion,
  getBookStructure,
  getBookTrashSummary,
  listBookTrash,
  moveBookItem,
  nameBookSceneVersion,
  renameBookItem,
  restoreBookItem,
  restoreBookSceneVersion,
  saveBookSceneText,
  trashBookItem
} from './services/structure-service'
import {
  addFragment,
  addSeed,
  addTag,
  editFragment,
  editSeed,
  getLibraryData,
  latestLibraryCopyAt,
  LibraryDataError,
  listCommonplace,
  listTags,
  mergeTag,
  listSeedBoard,
  noteWritingDay,
  promoteSeedToBook,
  renameTag,
  restoreFragment,
  restoreLibraryData,
  restoreSeed,
  restoreTag,
  trashFragment,
  trashSeed,
  trashTag,
  writingWeek
} from './services/library-data-service'
import { chooseFragmentOfTheDay, chooseOfTheDay, localDateKey } from './services/fragment-of-the-day'
import { findContinueWriting, pastWritingWeek } from './services/home-service'
import { moveBookToTrash, restoreBookFromTrash } from './services/trash-service'
import { cleanAuthorName, saveSettings, type Settings } from './settings'
import { StorageError } from './storage/errors'
import { currentTheme, setTheme, toggleTheme } from './theme'
import { preparePortrait } from './portrait-image'
import { prepareIllustration } from './illustration-image'
import { prepareCoverImage } from './cover-image'
import { removeBookCoverImage, restoreBookCoverImage, setBookCoverImage } from './services/cover-image-service'
import type { GrammarServer } from './grammar/grammar-server'
import type {
  AddGrammarExceptionResult,
  GrammarCheckResult,
  GrammarStatus,
  GrammarWordsResult,
  RemoveGrammarExceptionResult
} from '../shared/grammar'
import {
  addScopeGrammarException,
  removeScopeGrammarException,
  scopeGrammarWords
} from './services/grammar-exception-service'
import type {
  IllustrationImageResult,
  IllustrationListResult,
  ReorderIllustrationsResult,
  RestoreIllustrationResult,
  SaveIllustrationResult,
  TrashIllustrationResult
} from '../shared/illustrations'
import {
  addBookIllustration,
  bookIllustrationImage,
  listBookIllustrations,
  reorderBookIllustrations,
  restoreBookIllustration,
  saveBookIllustration,
  trashBookIllustration
} from './services/illustration-service'

// Todos os pedidos que as telas podem fazer ao processo principal.
// Cada canal aqui corresponde a uma função de src/shared/api.ts (e do preload).
// Os handlers só recebem o pedido e chamam o service certo: as regras ficam nos services.

export interface IpcContext {
  libraryDir: string
  settingsPath: string
  settings: Settings
  /** O corretor gramatical (LanguageTool neste computador; etapa G). */
  grammar: GrammarServer
}

// Livros que já ganharam a cópia de segurança "de abertura" nesta sessão do app.
// Uma por sessão basta: a cópia guarda como o livro estava ANTES do que for feito
// agora. Sem isto, cada volta para a Visão geral depois de editar faria outra cópia,
// e as antigas (talvez as importantes) iriam sendo apagadas.
const copiedThisSession = new Set<string>()

export function registerIpcHandlers(context: IpcContext): void {
  ipcMain.handle('theme:toggle', () => {
    const theme = toggleTheme()
    updateSettings(context, { theme })
    return theme
  })

  // Aparência (D6): o tema e a cor de destaque, escolhidos na tela Configurações.
  ipcMain.handle('appearance:get', (): Appearance => ({ theme: currentTheme(), accent: context.settings.accent }))

  ipcMain.handle('theme:set', (_event, theme: unknown): Theme => {
    const chosen = setTheme(theme === 'dark' ? 'dark' : 'light')
    updateSettings(context, { theme: chosen })
    return chosen
  })

  ipcMain.handle('appearance:set-accent', (_event, accent: unknown): Accent => {
    const chosen = ACCENTS.find((item) => item === accent) ?? 'navy'
    updateSettings(context, { accent: chosen })
    return chosen
  })

  // O nome do autor (ajuste 5): um só para todos os livros, escolhido em Configurações.
  ipcMain.handle('settings:get-author-name', (): string => context.settings.authorName)

  ipcMain.handle('settings:set-author-name', (_event, name: unknown): string => {
    const authorName = cleanAuthorName(name)
    updateSettings(context, { authorName })
    return authorName
  })

  ipcMain.handle('library:location', () => context.libraryDir)

  // --- Banco da biblioteca (Stories Board e Commonplace) ---------------------------

  // Como nos livros: a cópia de segurança "de abertura" é feita uma vez por sessão.
  let libraryDataCopied = false

  ipcMain.handle('library-data:get', (): LibraryDataResult => {
    try {
      const counts = getLibraryData(context.libraryDir, { safetyCopy: !libraryDataCopied })
      libraryDataCopied = true
      return { status: 'ok', counts }
    } catch (error) {
      console.error('[inkbound] erro ao abrir o banco da biblioteca:', error)
      if (error instanceof StorageError && error.code === 'corrupt') {
        return { status: 'damaged', message: describeError(error), latestCopyAt: latestLibraryCopyAt(context.libraryDir) }
      }
      return { status: 'failed', message: describeError(error) }
    }
  })

  ipcMain.handle('library-data:restore', (): RestoreLibraryDataResult =>
    failSafe('restaurar a cópia de segurança da biblioteca', () => ({
      status: 'restored',
      copyCreatedAt: restoreLibraryData(context.libraryDir)
    }))
  )

  // --- Commonplace (fragmentos) ------------------------------------------------------

  ipcMain.handle('fragments:list', (): FragmentListResult =>
    failSafe('ler o Commonplace', () => ({
      status: 'ok',
      fragments: listCommonplace(context.libraryDir),
      tags: listTags(context.libraryDir)
    }))
  )

  ipcMain.handle('fragments:add', (_event, input: unknown): AddFragmentResult =>
    failSafe('guardar o fragmento', () => ({ status: 'added', fragment: addFragment(context.libraryDir, input) }))
  )

  ipcMain.handle('fragments:update', (_event, id: unknown, input: unknown): EditFragmentResult =>
    failSafe('salvar o fragmento', () => ({ status: 'saved', fragment: editFragment(context.libraryDir, id, input) }))
  )

  ipcMain.handle('fragments:trash', (_event, id: unknown): TrashFragmentResult =>
    failSafe('excluir o fragmento', () => ({ status: 'trashed', deletedAt: trashFragment(context.libraryDir, id) }))
  )

  // As tags do Commonplace (ajuste 42).
  ipcMain.handle('tags:add', (_event, name: unknown): AddTagResult =>
    failSafe('criar a tag', () => ({ status: 'ok', tag: addTag(context.libraryDir, name) }))
  )

  ipcMain.handle('tags:rename', (_event, id: unknown, name: unknown): ChangeTagResult =>
    failSafe('renomear a tag', () => {
      renameTag(context.libraryDir, id, name)
      return { status: 'ok' }
    })
  )

  ipcMain.handle('tags:merge', (_event, id: unknown, intoId: unknown): ChangeTagResult =>
    failSafe('juntar as tags', () => {
      mergeTag(context.libraryDir, id, intoId)
      return { status: 'ok' }
    })
  )

  ipcMain.handle('tags:trash', (_event, id: unknown): TrashTagResult =>
    failSafe('excluir a tag', () => ({ status: 'trashed', deletedAt: trashTag(context.libraryDir, id) }))
  )

  ipcMain.handle('tags:restore', (_event, id: unknown, deletedAt: unknown): ChangeTagResult =>
    failSafe('restaurar a tag', () => {
      restoreTag(context.libraryDir, id, deletedAt)
      return { status: 'ok' }
    })
  )

  // --- Guild (os nomes, ajuste 43) ---------------------------------------------------

  ipcMain.handle('guild:get', (): GuildResult =>
    failSafe('ler a Guild', () => ({ status: 'ok', ...readGuild(context.libraryDir) }))
  )

  ipcMain.handle('guild:add', (_event, names: unknown): AddGuildNamesResult =>
    failSafe('guardar na Guild', () => ({ status: 'ok', ...addGuildNames(context.libraryDir, names) }))
  )

  ipcMain.handle('guild:edit', (_event, id: unknown, input: unknown): ChangeGuildResult =>
    failSafe('salvar o nome', () => {
      editGuildName(context.libraryDir, id, input)
      return { status: 'ok' }
    })
  )

  ipcMain.handle('guild:trash', (_event, id: unknown): TrashGuildNameResult =>
    failSafe('excluir o nome', () => ({ status: 'trashed', deletedAt: trashGuildName(context.libraryDir, id) }))
  )

  ipcMain.handle('guild:restore', (_event, id: unknown, deletedAt: unknown): ChangeGuildResult =>
    failSafe('restaurar o nome', () => {
      restoreGuildName(context.libraryDir, id, deletedAt)
      return { status: 'ok' }
    })
  )

  ipcMain.handle('guild:set-flag', (_event, origin: unknown, flag: unknown): ChangeGuildResult =>
    failSafe('trocar a bandeira', () => {
      setGuildFlag(context.libraryDir, origin, flag)
      return { status: 'ok' }
    })
  )

  ipcMain.handle('guild:set-pennant', (_event, origin: unknown, color: unknown): ChangeGuildResult =>
    failSafe('trocar a cor da flâmula', () => {
      setGuildPennant(context.libraryDir, origin, color)
      return { status: 'ok' }
    })
  )

  // Fragmento do dia, para a estante. "another" é o "Outro →": sorteia outro.
  ipcMain.handle('fragments:of-the-day', (): FragmentOfTheDayResult =>
    failSafe('sortear o fragmento do dia', () => ({ status: 'ok', fragment: fragmentOfTheDay(context, false) }))
  )

  ipcMain.handle('fragments:another-of-the-day', (): FragmentOfTheDayResult =>
    failSafe('sortear outro fragmento', () => ({ status: 'ok', fragment: fragmentOfTheDay(context, true) }))
  )

  // --- Início ------------------------------------------------------------------------

  ipcMain.handle('home:get', (): HomeResult =>
    failSafe('montar o Início', () => ({
      status: 'ok',
      week: writingWeek(context.libraryDir),
      continueWriting: findContinueWriting(context.libraryDir),
      quest: questOfTheDay(context),
      backupReminder: findBackupReminder(context.libraryDir, context.settings) // nunca dá erro
    }))
  )

  // As setas da constelação: as semanas de antes, contadas pelo histórico dos textos.
  ipcMain.handle('home:past-week', (_event, weeksAgo: unknown): PastWeekResult =>
    failSafe('ver a semana', () => ({ status: 'ok', ...pastWritingWeek(context.libraryDir, weeksAgo) }))
  )

  // "Agora não" no lembrete de backup: guarda o dia de hoje, e o lembrete volta amanhã.
  ipcMain.handle('home:dismiss-backup-reminder', (): void => {
    updateSettings(context, { backupReminderDismissedOn: localDateKey(new Date()) })
  })

  ipcMain.handle('fragments:restore', (_event, id: unknown, deletedAt: unknown): RestoreFragmentResult =>
    failSafe('restaurar o fragmento', () => {
      restoreFragment(context.libraryDir, id, deletedAt)
      return { status: 'restored' }
    })
  )

  // --- Stories Board (o quadro de quests) ----------------------------------------------

  ipcMain.handle('seeds:list', (): SeedListResult =>
    failSafe('ler o quadro de seeds', () => ({ status: 'ok', seeds: listSeedBoard(context.libraryDir) }))
  )

  ipcMain.handle('seeds:add', (_event, input: unknown): AddSeedResult =>
    failSafe('pregar a seed', () => ({ status: 'added', seed: addSeed(context.libraryDir, input) }))
  )

  ipcMain.handle('seeds:update', (_event, id: unknown, input: unknown): EditSeedResult =>
    failSafe('salvar a seed', () => ({ status: 'saved', seed: editSeed(context.libraryDir, id, input) }))
  )

  ipcMain.handle('seeds:trash', (_event, id: unknown): TrashSeedResult =>
    failSafe('excluir a seed', () => ({ status: 'trashed', deletedAt: trashSeed(context.libraryDir, id) }))
  )

  ipcMain.handle('seeds:restore', (_event, id: unknown, deletedAt: unknown): RestoreSeedResult =>
    failSafe('restaurar a seed', () => {
      restoreSeed(context.libraryDir, id, deletedAt)
      return { status: 'restored' }
    })
  )

  // --- "Pegue essa quest": a quest vira livro (AJ20) ---------------------------------

  ipcMain.handle('seed-story:promote', (_event, seedId: unknown): PromoteSeedResult =>
    failSafe('promover a seed a livro', () => ({ status: 'promoted', ...promoteSeedToBook(context.libraryDir, seedId) }))
  )

  // --- Backup -----------------------------------------------------------------

  ipcMain.handle('backup:status', (): BackupStatus => backupStatus(context))

  ipcMain.handle('backup:choose-folder', async (event): Promise<ChooseBackupDirResult> => {
    // Janela nativa do Windows para escolher uma pasta.
    const window = BrowserWindow.fromWebContents(event.sender)
    const options: OpenDialogOptions = {
      title: 'Escolha a pasta dos backups (de preferência no HD externo)',
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: context.settings.backupDir ?? undefined
    }
    const choice = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options)
    const chosen = choice.filePaths[0]
    if (choice.canceled || !chosen) return { status: 'cancelled' }

    const check = checkBackupDir(chosen, context.libraryDir)
    if (check.status === 'invalid') return check

    updateSettings(context, { backupDir: chosen })
    return { status: 'chosen', backup: backupStatus(context) }
  })

  ipcMain.handle('backup:run', async (): Promise<RunBackupResult> => {
    const backupDir = context.settings.backupDir
    if (!backupDir) return { status: 'no-folder' }
    try {
      const report = await createBackup(context.libraryDir, backupDir, PDF_FONTS, new Date(), context.settings.authorName)
      updateSettings(context, { lastBackupAt: report.createdAt })
      return { status: 'done', report }
    } catch (error) {
      console.error('[inkbound] erro no backup:', error)
      if (error instanceof StorageError && error.code === 'unavailable') {
        return { status: 'unavailable', message: error.message }
      }
      return { status: 'failed', message: describeError(error) }
    }
  })

  // --- Cópia para ler ("Salvar uma cópia para ler…") -----------------------------

  // A pasta da última cópia salva: o "Abrir a pasta" do aviso abre só ela (as telas
  // não mandam caminho nenhum para abrir).
  let lastReadableCopy: string | null = null

  // null = todos os livros (cartão do backup); o nome da pasta do livro = só ele (Visão geral).
  ipcMain.handle('readable:save', async (event, folderName: unknown): Promise<SaveReadableCopyResult> => {
    if (folderName !== null && typeof folderName !== 'string') return { status: 'failed', message: 'Livro inválido.' }

    // Janela do Windows para escolher a pasta. Começa na última usada; senão, na do
    // backup; senão, na pasta acima da biblioteca (D:\Inkbound). Nunca em Documentos:
    // neste computador, Documentos fica no OneDrive.
    const window = BrowserWindow.fromWebContents(event.sender)
    const options: OpenDialogOptions = {
      title: folderName === null ? 'Onde salvar a cópia para ler de todos os livros' : 'Onde salvar a cópia para ler deste livro',
      buttonLabel: 'Salvar aqui',
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: context.settings.readableCopyDir ?? context.settings.backupDir ?? dirname(context.libraryDir)
    }
    const choice = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options)
    const chosen = choice.filePaths[0]
    if (choice.canceled || !chosen) return { status: 'cancelled' }

    const check = checkReadableCopyDir(chosen, context.libraryDir)
    if (check.status === 'invalid') return check
    updateSettings(context, { readableCopyDir: chosen })

    try {
      const report = await saveReadableCopy(
        context.libraryDir,
        chosen,
        PDF_FONTS,
        folderName,
        new Date(),
        context.settings.authorName
      )
      lastReadableCopy = report.path
      return { status: 'saved', report }
    } catch (error) {
      console.error('[inkbound] erro na cópia para ler:', error)
      return { status: 'failed', message: describeError(error) }
    }
  })

  ipcMain.handle('readable:open-folder', async (): Promise<void> => {
    if (lastReadableCopy && existsSync(lastReadableCopy)) await shell.openPath(lastReadableCopy)
  })

  // Um link que ela clicou (ajuste 29): abre no navegador dela, fora do app. Só sites; o
  // Inkbound continua sem acessar a internet (ver security.ts).
  ipcMain.handle('links:open', async (_event, link: unknown): Promise<boolean> => {
    const address = webAddress(link)
    if (!address) return false
    try {
      await shell.openExternal(address)
      return true
    } catch (error) {
      console.error('[inkbound] o link não abriu:', error)
      return false
    }
  })

  ipcMain.handle('books:list', (): ListBooksResult => {
    try {
      return { status: 'ok', entries: listBooks(context.libraryDir) }
    } catch (error) {
      console.error('[inkbound] erro ao listar livros:', error)
      return { status: 'failed', message: describeError(error) }
    }
  })

  ipcMain.handle('books:overview', (_event, folderName: unknown): BookOverviewResult => {
    try {
      const firstTime = typeof folderName === 'string' && !copiedThisSession.has(folderName)
      const overview = getBookOverview(context.libraryDir, folderName, {
        safetyCopy: firstTime,
        author: context.settings.authorName
      })
      copiedThisSession.add(overview.folderName)
      return { status: 'ok', overview }
    } catch (error) {
      console.error('[inkbound] erro ao abrir livro:', error)
      return { status: 'failed', message: describeError(error) }
    }
  })

  ipcMain.handle('books:update', (_event, folderName: unknown, input: unknown): UpdateBookResult => {
    try {
      return updateBookInfo(context.libraryDir, folderName, input)
    } catch (error) {
      console.error('[inkbound] erro ao salvar livro:', error)
      return { status: 'failed', message: describeError(error) }
    }
  })

  // A imagem de capa ou de contracapa (ajuste 24). Ela chega da tela como data URL (o
  // campo de arquivo leu o arquivo escolhido) e é reduzida aqui antes de ir para o livro.
  ipcMain.handle(
    'books:cover-image:set',
    (_event, folderName: unknown, side: unknown, dataUrl: unknown): SetCoverImageResult =>
      failSafe('guardar a imagem da capa', () => {
        const prepared = prepareCoverImage(dataUrl)
        if (!prepared) return { status: 'failed', message: 'Não foi possível ler essa imagem.' }
        return { status: 'saved', images: setBookCoverImage(context.libraryDir, folderName, side, prepared) }
      })
  )

  ipcMain.handle('books:cover-image:remove', (_event, folderName: unknown, side: unknown): RemoveCoverImageResult =>
    failSafe('tirar a imagem da capa', () => ({
      status: 'removed',
      ...removeBookCoverImage(context.libraryDir, folderName, side)
    }))
  )

  ipcMain.handle(
    'books:cover-image:restore',
    (_event, folderName: unknown, side: unknown, removedAt: unknown): RestoreCoverImageResult =>
      failSafe('desfazer a retirada da imagem da capa', () => ({
        status: 'restored',
        images: restoreBookCoverImage(context.libraryDir, folderName, side, removedAt)
      }))
  )

  // Mudar de estante (V4), pelo menu do livro em Meus livros.
  ipcMain.handle('books:move-to-shelf', (_event, folderName: unknown, shelf: unknown): MoveBookToShelfResult => {
    try {
      return { status: 'moved', book: moveBookToShelf(context.libraryDir, folderName, shelf) }
    } catch (error) {
      console.error('[inkbound] erro ao mudar o livro de estante:', error)
      return { status: 'failed', message: describeError(error) }
    }
  })

  ipcMain.handle('books:trash', async (_event, folderName: unknown): Promise<TrashBookResult> => {
    try {
      return { status: 'trashed', trashId: await moveBookToTrash(context.libraryDir, folderName) }
    } catch (error) {
      console.error('[inkbound] erro ao mover livro para a lixeira:', error)
      return { status: 'failed', message: describeError(error) }
    }
  })

  ipcMain.handle('books:restore', async (_event, trashId: unknown): Promise<RestoreBookResult> => {
    try {
      return { status: 'restored', folderName: await restoreBookFromTrash(context.libraryDir, trashId) }
    } catch (error) {
      console.error('[inkbound] erro ao restaurar livro:', error)
      return { status: 'failed', message: describeError(error) }
    }
  })

  ipcMain.handle('books:safety-info', (_event, folderName: unknown): SafetyCopyInfoResult => {
    try {
      return { status: 'ok', info: getSafetyCopyInfo(context.libraryDir, folderName) }
    } catch (error) {
      return { status: 'failed', message: describeError(error) }
    }
  })

  ipcMain.handle('books:restore-safety-copy', (_event, folderName: unknown): RestoreSafetyCopyResult => {
    try {
      return { status: 'restored', copyCreatedAt: restoreFromSafetyCopy(context.libraryDir, folderName) }
    } catch (error) {
      console.error('[inkbound] erro ao restaurar cópia de segurança:', error)
      return { status: 'failed', message: describeError(error) }
    }
  })

  ipcMain.handle('books:create', (_event, input: unknown): CreateBookResult => {
    try {
      return createBook(context.libraryDir, input)
    } catch (error) {
      // Erro inesperado (sem permissão, disco cheio, HD desconectado...):
      // volta como resposta, para a tela mostrar uma mensagem em vez de travar.
      console.error('[inkbound] erro ao criar livro:', error)
      return { status: 'failed', message: describeError(error) }
    }
  })

  // --- Estrutura do livro (partes, capítulos e cenas) ---------------------------

  const { libraryDir } = context

  ipcMain.handle('structure:get', (_event, folderName: unknown, language: unknown): StructureResult =>
    failSafe('ler a estrutura do livro', () => ({
      status: 'ok',
      nodes: getBookStructure(libraryDir, folderName, language)
    }))
  )

  ipcMain.handle('structure:add-part', (_event, folderName: unknown): AddItemResult =>
    failSafe('criar parte', () => ({ status: 'added', ...addBookPart(libraryDir, folderName) }))
  )

  ipcMain.handle('structure:add-chapter', (_event, folderName: unknown, partId: unknown): AddItemResult =>
    failSafe('criar capítulo', () => ({ status: 'added', ...addBookChapter(libraryDir, folderName, partId) }))
  )

  ipcMain.handle('structure:add-scene', (_event, folderName: unknown, chapterId: unknown): AddItemResult =>
    failSafe('criar cena', () => ({ status: 'added', ...addBookScene(libraryDir, folderName, chapterId) }))
  )

  ipcMain.handle(
    'structure:rename',
    (_event, folderName: unknown, language: unknown, itemId: unknown, title: unknown): StructureChangeResult =>
      failSafe('renomear item', () => {
        renameBookItem(libraryDir, folderName, language, itemId, title)
        return { status: 'done' }
      })
  )

  ipcMain.handle(
    'structure:move',
    (_event, folderName: unknown, itemId: unknown, direction: unknown): StructureChangeResult =>
      failSafe('mover item', () => {
        moveBookItem(libraryDir, folderName, itemId, direction)
        return { status: 'done' }
      })
  )

  ipcMain.handle('structure:trash-summary', (_event, folderName: unknown, itemId: unknown): TrashSummaryResult =>
    failSafe('contar o texto do item', () => ({
      status: 'ok',
      summary: getBookTrashSummary(libraryDir, folderName, itemId)
    }))
  )

  ipcMain.handle('structure:trash', (_event, folderName: unknown, itemId: unknown): TrashItemResult =>
    failSafe('mover item para a lixeira', () => ({
      status: 'trashed',
      deletedAt: trashBookItem(libraryDir, folderName, itemId)
    }))
  )

  ipcMain.handle('structure:trash-list', (_event, folderName: unknown, language: unknown): TrashListResult =>
    failSafe('ler a lixeira do livro', () => ({
      status: 'ok',
      entries: listBookTrash(libraryDir, folderName, language)
    }))
  )

  // O resto da lixeira (D1): personagens, lugares, eventos, notas e comentários.
  ipcMain.handle('trash:list-records', (_event, folderName: unknown, language: unknown): TrashedRecordsResult =>
    failSafe('ler a lixeira do livro', () => ({
      status: 'ok',
      records: listBookTrashedRecords(libraryDir, folderName, language)
    }))
  )

  ipcMain.handle(
    'trash:restore-record',
    (_event, folderName: unknown, kind: unknown, id: unknown, deletedAt: unknown): RestoreRecordResult =>
      failSafe('restaurar da lixeira', () => {
        restoreBookRecord(libraryDir, folderName, kind, id, deletedAt)
        return { status: 'restored' }
      })
  )

  ipcMain.handle(
    'structure:restore',
    (_event, folderName: unknown, itemId: unknown, deletedAt: unknown): StructureChangeResult =>
      failSafe('restaurar item', () => {
        restoreBookItem(libraryDir, folderName, itemId, deletedAt)
        return { status: 'done' }
      })
  )

  // --- Brainstorm do livro (uma página só, sem idioma) ------------------------------

  ipcMain.handle('brainstorm:get', (_event, folderName: unknown): BrainstormResult =>
    failSafe('ler o Brainstorm', () => ({ status: 'ok', ...getBookBrainstorm(libraryDir, folderName) }))
  )

  ipcMain.handle('brainstorm:save', (_event, folderName: unknown, doc: unknown): SaveBrainstormResult =>
    failSafe('salvar o Brainstorm', () => ({
      status: 'saved',
      wordCount: saveBookBrainstorm(libraryDir, folderName, doc)
    }))
  )

  // --- Comentários no texto -----------------------------------------------------------

  ipcMain.handle(
    'comments:list-book',
    (_event, folderName: unknown, language: unknown): BookCommentsResult =>
      failSafe('ler os comentários do livro', () => ({
        status: 'ok',
        comments: listBookComments(libraryDir, folderName, language)
      }))
  )

  ipcMain.handle(
    'comments:list',
    (_event, folderName: unknown, language: unknown, sceneId: unknown): CommentListResult =>
      failSafe('ler os comentários', () => ({
        status: 'ok',
        comments: listBookSceneComments(libraryDir, folderName, language, sceneId)
      }))
  )

  ipcMain.handle(
    'comments:add',
    (_event, folderName: unknown, language: unknown, sceneId: unknown, input: unknown): SaveCommentResult =>
      failSafe('guardar o comentário', () => ({
        status: 'saved',
        comment: addBookComment(libraryDir, folderName, language, sceneId, input)
      }))
  )

  ipcMain.handle('comments:update', (_event, folderName: unknown, id: unknown, input: unknown): SaveCommentResult =>
    failSafe('salvar o comentário', () => ({ status: 'saved', comment: editBookComment(libraryDir, folderName, id, input) }))
  )

  ipcMain.handle('comments:resolve', (_event, folderName: unknown, id: unknown, resolved: unknown): SaveCommentResult =>
    failSafe('resolver o comentário', () => ({
      status: 'saved',
      comment: resolveBookComment(libraryDir, folderName, id, resolved)
    }))
  )

  ipcMain.handle('comments:trash', (_event, folderName: unknown, id: unknown): TrashCommentResult =>
    failSafe('excluir o comentário', () => ({ status: 'trashed', deletedAt: trashBookComment(libraryDir, folderName, id) }))
  )

  ipcMain.handle('comments:restore', (_event, folderName: unknown, id: unknown, deletedAt: unknown): RestoreCommentResult =>
    failSafe('restaurar o comentário', () => {
      restoreBookComment(libraryDir, folderName, id, deletedAt)
      return { status: 'restored' }
    })
  )

  // --- Personagens do livro ------------------------------------------------------------

  ipcMain.handle('characters:list', (_event, folderName: unknown): CharacterListResult =>
    failSafe('ler os personagens', () => ({ status: 'ok', characters: listBookCharacters(libraryDir, folderName) }))
  )

  ipcMain.handle('characters:add', (_event, folderName: unknown, name: unknown): SaveCharacterResult =>
    failSafe('criar o personagem', () => ({ status: 'saved', character: addBookCharacter(libraryDir, folderName, name) }))
  )

  ipcMain.handle('characters:save', (_event, folderName: unknown, id: unknown, input: unknown): SaveCharacterResult =>
    failSafe('salvar o personagem', () => ({
      status: 'saved',
      character: saveBookCharacter(libraryDir, folderName, id, input)
    }))
  )

  ipcMain.handle('characters:trash', (_event, folderName: unknown, id: unknown): TrashCharacterResult =>
    failSafe('excluir o personagem', () => ({ status: 'trashed', deletedAt: trashBookCharacter(libraryDir, folderName, id) }))
  )

  ipcMain.handle(
    'characters:restore',
    (_event, folderName: unknown, id: unknown, deletedAt: unknown): RestoreCharacterResult =>
      failSafe('restaurar o personagem', () => {
        restoreBookCharacter(libraryDir, folderName, id, deletedAt)
        return { status: 'restored' }
      })
  )

  ipcMain.handle('characters:relate', (_event, folderName: unknown, input: unknown): RelationChangeResult =>
    failSafe('ligar os personagens', () => ({ status: 'ok', ...relateBookCharacters(libraryDir, folderName, input) }))
  )

  // O retrato (D7): pôr a imagem que ela escolheu na tela (ela é reduzida e vai para
  // dentro do livro), tirar, ou devolver a que estava (o Desfazer de tirar).
  ipcMain.handle('characters:choose-portrait', (_event, folderName: unknown, id: unknown, dataUrl: unknown): PortraitResult =>
    failSafe('pôr a imagem do retrato', () => {
      const image = preparePortrait(dataUrl)
      if (!image) return { status: 'failed', message: 'Não foi possível ler essa imagem.' }
      return { status: 'saved', character: setBookPortrait(libraryDir, folderName, id, image) }
    })
  )

  ipcMain.handle('characters:set-portrait', (_event, folderName: unknown, id: unknown, dataUrl: unknown): PortraitResult =>
    failSafe('trocar a imagem do retrato', () => ({
      status: 'saved',
      character: setBookPortrait(libraryDir, folderName, id, portraitFromDataUrl(dataUrl))
    }))
  )

  ipcMain.handle('characters:unrelate', (_event, folderName: unknown, relationId: unknown): RelationChangeResult =>
    failSafe('tirar a relação', () => ({ status: 'ok', ...unrelateBookCharacters(libraryDir, folderName, relationId) }))
  )

  // --- Lugares do livro --------------------------------------------------------------

  ipcMain.handle('places:list', (_event, folderName: unknown): PlaceListResult =>
    failSafe('ler os lugares', () => ({ status: 'ok', places: listBookPlaces(libraryDir, folderName) }))
  )

  ipcMain.handle('places:add', (_event, folderName: unknown): SavePlaceResult =>
    failSafe('criar o lugar', () => ({ status: 'saved', place: addBookPlace(libraryDir, folderName) }))
  )

  ipcMain.handle('places:save', (_event, folderName: unknown, id: unknown, input: unknown): SavePlaceResult =>
    failSafe('salvar o lugar', () => ({ status: 'saved', place: saveBookPlace(libraryDir, folderName, id, input) }))
  )

  ipcMain.handle('places:trash', (_event, folderName: unknown, id: unknown): TrashPlaceResult =>
    failSafe('excluir o lugar', () => ({ status: 'trashed', deletedAt: trashBookPlace(libraryDir, folderName, id) }))
  )

  ipcMain.handle(
    'places:restore',
    (_event, folderName: unknown, id: unknown, deletedAt: unknown): RestorePlaceResult =>
      failSafe('restaurar o lugar', () => {
        restoreBookPlace(libraryDir, folderName, id, deletedAt)
        return { status: 'restored' }
      })
  )

  // --- Busca rápida (Ctrl+K): procurar no texto do manuscrito ------------------------

  ipcMain.handle('search:text', (_event, folderName: unknown, language: unknown, query: unknown): TextSearchResult =>
    failSafe('procurar no texto', () => ({ status: 'ok', hits: searchBookText(libraryDir, folderName, language, query) }))
  )

  // --- Referências do livro ----------------------------------------------------------

  ipcMain.handle('references:list', (_event, folderName: unknown, language: unknown): BookReferencesResult =>
    failSafe('ler as referências do livro', () => ({
      status: 'ok',
      references: listBookReferences(libraryDir, folderName, language)
    }))
  )

  // --- Corretor gramatical (G1) -------------------------------------------------------
  // A tela manda um texto e o idioma dele; o main liga a LanguageTool (se preciso) e
  // devolve os problemas achados. Nada sai do computador.

  ipcMain.handle('grammar:status', (): GrammarStatus => context.grammar.status())

  ipcMain.handle('grammar:check', (_event, text: unknown, language: unknown): Promise<GrammarCheckResult> =>
    context.grammar.check(text, language)
  )

  // O que não é erro neste livro (G3): ignorados, dicionário, regras desligadas e os nomes.
  // scope: a pasta do livro, ou null = o Stories Board e o Commonplace (ajuste 25).
  ipcMain.handle('grammar:words', (_event, scope: unknown): GrammarWordsResult =>
    failSafe('ler o dicionário do corretor', () => ({ status: 'ok', ...scopeGrammarWords(libraryDir, scope) }))
  )

  ipcMain.handle('grammar:add-exception', (_event, scope: unknown, input: unknown): AddGrammarExceptionResult =>
    failSafe('guardar no dicionário do corretor', () => ({
      status: 'ok',
      exception: addScopeGrammarException(libraryDir, scope, input)
    }))
  )

  ipcMain.handle('grammar:remove-exception', (_event, scope: unknown, id: unknown): RemoveGrammarExceptionResult =>
    failSafe('tirar do dicionário do corretor', () => {
      removeScopeGrammarException(libraryDir, scope, id)
      return { status: 'removed' }
    })
  )

  // --- Ilustrações do livro (D8a) ---------------------------------------------------

  ipcMain.handle('illustrations:list', (_event, folderName: unknown): IllustrationListResult =>
    failSafe('ler as ilustrações', () => ({ status: 'ok', illustrations: listBookIllustrations(libraryDir, folderName) }))
  )

  // A imagem inteira de uma ilustração, para o manuscrito (D8b).
  ipcMain.handle('illustrations:image', (_event, folderName: unknown, id: unknown): IllustrationImageResult =>
    failSafe('ler a imagem da ilustração', () => ({ status: 'ok', dataUrl: bookIllustrationImage(libraryDir, folderName, id) }))
  )

  // A imagem chega da tela como data URL (o campo de arquivo leu o arquivo escolhido) e
  // é reduzida aqui antes de ir para dentro do livro.
  ipcMain.handle('illustrations:add', (_event, folderName: unknown, dataUrl: unknown, name: unknown): SaveIllustrationResult =>
    failSafe('guardar a ilustração', () => {
      const prepared = prepareIllustration(dataUrl)
      if (!prepared) return { status: 'failed', message: 'Não foi possível ler essa imagem.' }
      return { status: 'saved', illustration: addBookIllustration(libraryDir, folderName, prepared, name) }
    })
  )

  ipcMain.handle('illustrations:save', (_event, folderName: unknown, id: unknown, input: unknown): SaveIllustrationResult =>
    failSafe('salvar a ilustração', () => ({ status: 'saved', illustration: saveBookIllustration(libraryDir, folderName, id, input) }))
  )

  ipcMain.handle(
    'illustrations:reorder',
    (_event, folderName: unknown, afterId: unknown, ids: unknown): ReorderIllustrationsResult =>
      failSafe('mudar a ordem das ilustrações', () => ({
        status: 'ok',
        illustrations: reorderBookIllustrations(libraryDir, folderName, afterId, ids)
      }))
  )

  ipcMain.handle('illustrations:trash', (_event, folderName: unknown, id: unknown): TrashIllustrationResult =>
    failSafe('excluir a ilustração', () => ({ status: 'trashed', deletedAt: trashBookIllustration(libraryDir, folderName, id) }))
  )

  ipcMain.handle(
    'illustrations:restore',
    (_event, folderName: unknown, id: unknown, deletedAt: unknown): RestoreIllustrationResult =>
      failSafe('restaurar a ilustração', () => {
        restoreBookIllustration(libraryDir, folderName, id, deletedAt)
        return { status: 'restored' }
      })
  )

  // --- Notas do livro ----------------------------------------------------------------

  ipcMain.handle('notes:list', (_event, folderName: unknown): NoteListResult =>
    failSafe('ler as notas', () => ({ status: 'ok', notes: listBookNotes(libraryDir, folderName) }))
  )

  ipcMain.handle('notes:add', (_event, folderName: unknown): SaveNoteResult =>
    failSafe('criar a nota', () => ({ status: 'saved', note: addBookNote(libraryDir, folderName) }))
  )

  ipcMain.handle('notes:save', (_event, folderName: unknown, id: unknown, input: unknown): SaveNoteResult =>
    failSafe('salvar a nota', () => ({ status: 'saved', note: saveBookNote(libraryDir, folderName, id, input) }))
  )

  ipcMain.handle('notes:trash', (_event, folderName: unknown, id: unknown): TrashNoteResult =>
    failSafe('excluir a nota', () => ({ status: 'trashed', deletedAt: trashBookNote(libraryDir, folderName, id) }))
  )

  ipcMain.handle(
    'notes:restore',
    (_event, folderName: unknown, id: unknown, deletedAt: unknown): RestoreNoteResult =>
      failSafe('restaurar a nota', () => {
        restoreBookNote(libraryDir, folderName, id, deletedAt)
        return { status: 'restored' }
      })
  )

  // --- Linha do tempo do livro ---------------------------------------------------------

  ipcMain.handle('timeline:list', (_event, folderName: unknown): TimelineListResult =>
    failSafe('ler a linha do tempo', () => ({ status: 'ok', ...listBookTimeline(libraryDir, folderName) }))
  )

  ipcMain.handle('timeline:reorder', (_event, folderName: unknown, year: unknown, ids: unknown): ReorderTimelineResult =>
    failSafe('mudar a ordem dos eventos', () => ({ status: 'ok', events: reorderBookEvents(libraryDir, folderName, year, ids) }))
  )

  ipcMain.handle('timeline:set-year-word', (_event, folderName: unknown, word: unknown): YearWordResult =>
    failSafe('trocar a palavra do ano', () => ({ status: 'saved', yearWord: setBookYearWord(libraryDir, folderName, word) }))
  )

  ipcMain.handle('timeline:set-start', (_event, folderName: unknown, year: unknown): StoryStartResult =>
    failSafe('marcar onde a história começa', () => ({
      status: 'saved',
      storyStart: setBookStoryStart(libraryDir, folderName, year)
    }))
  )

  ipcMain.handle('timeline:add', (_event, folderName: unknown, year: unknown): SaveTimelineEventResult =>
    failSafe('criar o evento', () => ({ status: 'saved', event: addBookEvent(libraryDir, folderName, year) }))
  )

  ipcMain.handle('timeline:save', (_event, folderName: unknown, id: unknown, input: unknown): SaveTimelineEventResult =>
    failSafe('salvar o evento', () => ({ status: 'saved', event: saveBookEvent(libraryDir, folderName, id, input) }))
  )

  ipcMain.handle('timeline:trash', (_event, folderName: unknown, id: unknown): TrashTimelineEventResult =>
    failSafe('excluir o evento', () => ({ status: 'trashed', deletedAt: trashBookEvent(libraryDir, folderName, id) }))
  )

  ipcMain.handle(
    'timeline:restore',
    (_event, folderName: unknown, id: unknown, deletedAt: unknown): RestoreTimelineEventResult =>
      failSafe('restaurar o evento', () => {
        restoreBookEvent(libraryDir, folderName, id, deletedAt)
        return { status: 'restored' }
      })
  )

  ipcMain.handle(
    'characters:appearances',
    (_event, folderName: unknown, language: unknown, names: unknown): AppearancesResult =>
      failSafe('procurar o personagem no texto', () => ({
        status: 'ok',
        chapters: bookAppearances(libraryDir, folderName, language, names)
      }))
  )

  // --- Texto das cenas -------------------------------------------------------------

  ipcMain.handle('text:get', (_event, folderName: unknown, language: unknown, sceneId: unknown): SceneTextResult =>
    failSafe('ler o texto da cena', () => ({
      status: 'ok',
      ...getBookSceneText(libraryDir, folderName, language, sceneId)
    }))
  )

  ipcMain.handle(
    'text:save',
    (_event, folderName: unknown, language: unknown, sceneId: unknown, doc: unknown): SaveSceneTextResult =>
      failSafe('salvar o texto da cena', () => {
        const wordCount = saveBookSceneText(libraryDir, folderName, language, sceneId, doc)
        noteWritingDay(libraryDir) // a constelação da semana no Início (nunca dá erro)
        return { status: 'saved', wordCount }
      })
  )

  // --- Histórico de versões ---------------------------------------------------------

  ipcMain.handle(
    'history:get',
    (_event, folderName: unknown, language: unknown, sceneId: unknown): SceneHistoryResult =>
      failSafe('ler o histórico do texto', () => ({
        status: 'ok',
        history: getBookSceneHistory(libraryDir, folderName, language, sceneId)
      }))
  )

  ipcMain.handle(
    'history:version',
    (_event, folderName: unknown, language: unknown, sceneId: unknown, versionId: unknown): SceneVersionResult =>
      failSafe('ler uma versão do texto', () => ({
        status: 'ok',
        doc: getBookSceneVersion(libraryDir, folderName, language, sceneId, versionId)
      }))
  )

  ipcMain.handle(
    'history:name',
    (_event, folderName: unknown, language: unknown, sceneId: unknown, name: unknown): StructureChangeResult =>
      failSafe('guardar a versão', () => {
        nameBookSceneVersion(libraryDir, folderName, language, sceneId, name)
        return { status: 'done' }
      })
  )

  ipcMain.handle(
    'history:restore',
    (_event, folderName: unknown, language: unknown, sceneId: unknown, versionId: unknown): StructureChangeResult =>
      failSafe('restaurar a versão', () => {
        restoreBookSceneVersion(libraryDir, folderName, language, sceneId, versionId)
        return { status: 'done' }
      })
  )
}

// Executa um pedido. Se der erro, registra o detalhe no terminal e responde
// { status: 'failed' } com uma mensagem legível, para a tela mostrar em vez de travar.
function failSafe<T>(action: string, work: () => T): T | { status: 'failed'; message: string } {
  try {
    return work()
  } catch (error) {
    console.error(`[inkbound] erro ao ${action}:`, error)
    return { status: 'failed', message: describeError(error) }
  }
}

// Atualiza as configurações em memória e no settings.json.
function updateSettings(context: IpcContext, changes: Partial<Settings>): void {
  context.settings = { ...context.settings, ...changes }
  try {
    saveSettings(context.settingsPath, context.settings)
  } catch (error) {
    // Não conseguir guardar uma configuração não é motivo para atrapalhar quem está escrevendo.
    console.error(`[inkbound] não foi possível salvar as configurações: ${String(error)}`)
  }
}

// Escolhe o fragmento do dia (regras em fragment-of-the-day.ts) e guarda a escolha
// nas configurações, se ela mudou: assim reabrir o app no mesmo dia mostra o mesmo.
// A quest do dia no Início: só as que não têm um conto começado (de antes de a quest virar
// livro direto, AJ20), a mesma o dia todo.
function questOfTheDay(context: IpcContext): Seed | null {
  const today = localDateKey(new Date())
  const ready = listSeedBoard(context.libraryDir).filter((seed) => (seed.story?.wordCount ?? 0) === 0)
  const saved = context.settings.questOfTheDay
  const id = chooseOfTheDay(
    ready.map((seed) => seed.id),
    saved && { date: saved.date, id: saved.seedId },
    today
  )
  const next = id ? { date: today, seedId: id } : null
  if (next?.date !== saved?.date || next?.seedId !== saved?.seedId) {
    updateSettings(context, { questOfTheDay: next })
  }
  return ready.find((seed) => seed.id === id) ?? null
}

function fragmentOfTheDay(context: IpcContext, another: boolean): Fragment | null {
  const today = localDateKey(new Date())
  const fragments = listCommonplace(context.libraryDir)
  const saved = context.settings.fragmentOfTheDay
  const id = chooseFragmentOfTheDay(fragments.map((fragment) => fragment.id), saved, today, { another })
  const next = id ? { date: today, fragmentId: id } : null
  if (next?.date !== saved?.date || next?.fragmentId !== saved?.fragmentId) {
    updateSettings(context, { fragmentOfTheDay: next })
  }
  return fragments.find((fragment) => fragment.id === id) ?? null
}

function backupStatus(context: IpcContext): BackupStatus {
  const { backupDir, lastBackupAt } = context.settings
  const check = backupDir ? checkBackupDir(backupDir, context.libraryDir) : null
  return {
    backupDir,
    lastBackupAt,
    available: backupDir !== null && existsSync(backupDir),
    sameDiskAsLibrary: check?.status === 'ok' && check.sameDiskAsLibrary
  }
}

function describeError(error: unknown): string {
  if (error instanceof StorageError || error instanceof StructureError || error instanceof LibraryDataError) {
    return error.message
  }
  const code = (error as NodeJS.ErrnoException).code
  if (code === 'EPERM' || code === 'EACCES' || code === 'EBUSY') {
    return 'O Windows não deixou mexer na pasta agora (talvez o antivírus ou o Explorer esteja usando). Tente de novo em alguns segundos.'
  }
  if (code === 'ENOSPC') return 'Não há espaço livre no disco.'
  if (code === 'ENOENT') return 'A pasta da biblioteca não está acessível (o disco está conectado?).'
  return `Erro inesperado: ${String(error)}`
}
