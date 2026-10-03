import { ipcMain } from 'electron'
import type {
  BookOverviewResult,
  CreateBookResult,
  ListBooksResult,
  RestoreBookResult,
  RestoreSafetyCopyResult,
  SafetyCopyInfoResult,
  TrashBookResult,
  UpdateBookResult
} from '../shared/book'
import {
  createBook,
  getBookOverview,
  getSafetyCopyInfo,
  listBooks,
  restoreFromSafetyCopy,
  updateBookInfo
} from './services/library-service'
import { moveBookToTrash, restoreBookFromTrash } from './services/trash-service'
import { saveSettings, type Settings } from './settings'
import { StorageError } from './storage/errors'
import { toggleTheme } from './theme'

// Todos os pedidos que as telas podem fazer ao processo principal.
// Cada canal aqui corresponde a uma função de src/shared/api.ts (e do preload).
// Os handlers só recebem o pedido e chamam o service certo: as regras ficam nos services.

export interface IpcContext {
  libraryDir: string
  settingsPath: string
  settings: Settings
}

// Livros que já ganharam a cópia de segurança "de abertura" nesta sessão do app.
// Uma por sessão basta: a cópia guarda como o livro estava ANTES do que for feito
// agora. Sem isto, cada volta para a Visão geral depois de editar faria outra cópia,
// e as antigas (talvez as importantes) iriam sendo apagadas.
const copiedThisSession = new Set<string>()

export function registerIpcHandlers(context: IpcContext): void {
  ipcMain.handle('theme:toggle', () => {
    const theme = toggleTheme()
    context.settings = { ...context.settings, theme }
    try {
      saveSettings(context.settingsPath, context.settings)
    } catch (error) {
      // Não conseguir guardar o tema não é motivo para atrapalhar quem está escrevendo.
      console.error(`[inkbound] não foi possível salvar as configurações: ${String(error)}`)
    }
    return theme
  })

  ipcMain.handle('library:location', () => context.libraryDir)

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
      const overview = getBookOverview(context.libraryDir, folderName, { safetyCopy: firstTime })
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
}

function describeError(error: unknown): string {
  if (error instanceof StorageError) return error.message
  const code = (error as NodeJS.ErrnoException).code
  if (code === 'EPERM' || code === 'EACCES' || code === 'EBUSY') {
    return 'O Windows não deixou mexer na pasta agora (talvez o antivírus ou o Explorer esteja usando). Tente de novo em alguns segundos.'
  }
  if (code === 'ENOSPC') return 'Não há espaço livre no disco.'
  if (code === 'ENOENT') return 'A pasta da biblioteca não está acessível (o disco está conectado?).'
  return `Erro inesperado: ${String(error)}`
}
