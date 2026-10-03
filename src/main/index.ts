import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, BrowserWindow, ipcMain } from 'electron'
import { collectDiagnostics } from './diagnostics'
import { applySecurity } from './security'

// Em desenvolvimento, o electron-vite serve as telas por um servidor local (Vite)
// e informa o endereço nesta variável. Na versão empacotada ela não existe,
// e as telas são lidas direto dos arquivos em out/renderer.
const devServerUrl = process.env['ELECTRON_RENDERER_URL']
const rendererDir = join(__dirname, '../renderer')

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 600,
    show: false, // só aparece quando a tela estiver pronta, sem piscar em branco
    backgroundColor: '#F4F0E8',
    title: 'Inkbound',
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

app.whenReady().then(async () => {
  applySecurity({ devServerUrl, rendererDir })

  // TEMPORÁRIO (passo 1): "Inkbound.exe --diagnostics-out=arquivo.json" grava o
  // diagnóstico e fecha, sem abrir janela. Serve para testar a versão empacotada.
  const outArg = process.argv.find((arg) => arg.startsWith('--diagnostics-out='))
  if (outArg) {
    const diagnostics = await collectDiagnostics()
    writeFileSync(outArg.slice('--diagnostics-out='.length), JSON.stringify(diagnostics, null, 2))
    app.quit()
    return
  }

  ipcMain.handle('diagnostics:get', () => collectDiagnostics())
  createWindow()
})

// No Windows, fechar a última janela encerra o app.
app.on('window-all-closed', () => app.quit())
