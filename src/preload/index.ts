import { contextBridge, ipcRenderer } from 'electron'
import type { InkboundApi } from '../shared/api'

// O preload roda antes da tela carregar e é a única ponte entre ela e o main.
// Ele expõe uma API pequena e com nomes claros em window.inkbound.
// A tela nunca recebe o ipcRenderer em si: só estas funções.
const api: InkboundApi = {
  toggleTheme: () => ipcRenderer.invoke('theme:toggle'),
  getLibraryLocation: () => ipcRenderer.invoke('library:location'),
  listBooks: () => ipcRenderer.invoke('books:list'),
  getBookOverview: (folderName) => ipcRenderer.invoke('books:overview', folderName),
  createBook: (info) => ipcRenderer.invoke('books:create', info),
  updateBook: (folderName, info) => ipcRenderer.invoke('books:update', folderName, info),
  trashBook: (folderName) => ipcRenderer.invoke('books:trash', folderName),
  restoreBook: (trashId) => ipcRenderer.invoke('books:restore', trashId),
  getSafetyCopyInfo: (folderName) => ipcRenderer.invoke('books:safety-info', folderName),
  restoreSafetyCopy: (folderName) => ipcRenderer.invoke('books:restore-safety-copy', folderName),
  getBackupStatus: () => ipcRenderer.invoke('backup:status'),
  chooseBackupFolder: () => ipcRenderer.invoke('backup:choose-folder'),
  runBackup: () => ipcRenderer.invoke('backup:run')
}

contextBridge.exposeInMainWorld('inkbound', api)
