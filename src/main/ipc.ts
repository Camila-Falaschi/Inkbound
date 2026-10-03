import { ipcMain } from 'electron'
import type { BookOverviewResult, CreateBookResult, ListBooksResult } from '../shared/book'
import { createBook, getBookOverview, listBooks } from './services/library-service'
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
      return { status: 'ok', overview: getBookOverview(context.libraryDir, folderName) }
    } catch (error) {
      console.error('[inkbound] erro ao abrir livro:', error)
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
  if (code === 'EPERM' || code === 'EACCES') return 'Sem permissão para gravar na pasta da biblioteca.'
  if (code === 'ENOSPC') return 'Não há espaço livre no disco.'
  if (code === 'ENOENT') return 'A pasta da biblioteca não está acessível (o disco está conectado?).'
  return `Erro inesperado: ${String(error)}`
}
