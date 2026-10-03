import { join } from 'node:path'
import { app, BrowserWindow, ipcMain, Menu } from 'electron'
import { applySecurity } from './security'
import { currentTheme, initTheme, titleBarOverlay, toggleTheme, windowBackground } from './theme'

// Em desenvolvimento, o electron-vite serve as telas por um servidor local (Vite)
// e informa o endereço nesta variável. Na versão empacotada ela não existe,
// e as telas são lidas direto dos arquivos em out/renderer.
const devServerUrl = process.env['ELECTRON_RENDERER_URL']
const rendererDir = join(__dirname, '../renderer')

function createWindow(): void {
  const theme = currentTheme()

  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 600,
    show: false, // só aparece quando a tela estiver pronta, sem piscar em branco
    backgroundColor: windowBackground(theme),
    title: 'Inkbound',
    // Esconde a barra de título padrão do Windows: a nossa (TitleBar.tsx) ocupa o lugar.
    // Os botões minimizar/maximizar/fechar continuam nativos, desenhados por cima
    // do canto direito, com as cores do tema.
    titleBarStyle: 'hidden',
    titleBarOverlay: titleBarOverlay(theme),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      // As três linhas abaixo já são o padrão do Electron, mas ficam explícitas
      // porque são a base da segurança: a tela não tem acesso ao Node nem ao disco.
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // O corretor do Chromium pode baixar dicionários da internet.
      // Fica desligado até a etapa do corretor gramatical.
      spellcheck: false
    }
  })

  win.once('ready-to-show', () => win.show())

  if (devServerUrl) {
    // Em desenvolvimento, as mensagens do console da tela aparecem também no terminal.
    win.webContents.on('console-message', (event) => {
      console.log(`[tela] ${event.level}: ${event.message}`)
    })
    void win.loadURL(devServerUrl)
  } else {
    void win.loadFile(join(rendererDir, 'index.html'))
  }
}

app.whenReady().then(() => {
  applySecurity({ devServerUrl, rendererDir })
  initTheme()

  // O menu padrão do Electron fica invisível, mas os atalhos dele continuam valendo:
  // Ctrl+R recarrega a tela e Ctrl+W fecha a janela. Para quem está escrevendo, isso
  // é um risco, então na versão de uso real o menu é removido. Em desenvolvimento ele
  // fica, porque dá acesso às ferramentas de desenvolvedor (Ctrl+Shift+I).
  if (app.isPackaged) Menu.setApplicationMenu(null)

  ipcMain.handle('theme:toggle', () => toggleTheme())

  createWindow()
})

// No Windows, fechar a última janela encerra o app.
app.on('window-all-closed', () => app.quit())
