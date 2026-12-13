import { existsSync } from 'node:fs'
import { close as closeInspector, url as inspectorUrl } from 'node:inspector'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { app, BrowserWindow, dialog, Menu } from 'electron'
import appIcon from '../../build/icon.ico?asset'
import { guardWindowClose } from './close-guard'
import { refuseDebugLaunch } from './debug-guard'
import { GrammarServer, realServerDeps } from './grammar/grammar-server'
import { checkerPaths } from './grammar/language-tool'
import { registerIpcHandlers } from './ipc'
import { LAUNCH_LOG_NAME, LAUNCH_MESSAGES, noteLaunch, trimLaunchLog } from './launch-log'
import { resolveLibraryDir } from './library-location'
import { applySecurity } from './security'
import { loadSettings } from './settings'
import { currentTheme, initTheme, titleBarOverlay, windowBackground } from './theme'

// Em desenvolvimento, o electron-vite serve as telas por um servidor local (Vite)
// e informa o endereço nesta variável. Na versão empacotada ela não existe,
// e as telas são lidas direto dos arquivos em out/renderer.
const devServerUrl = process.env['ELECTRON_RENDERER_URL']
const rendererDir = join(__dirname, '../renderer')

// Em desenvolvimento, as configurações e dados internos do Electron ficam numa
// pasta separada (%APPDATA%\Inkbound-dev). Sem isso, "npm run dev" e o app
// instalado dividiriam a mesma pasta: o Windows não diferencia "inkbound" de
// "Inkbound". Precisa acontecer antes de qualquer outra coisa.
if (!app.isPackaged) {
  app.setPath('userData', join(app.getPath('appData'), 'Inkbound-dev'))
}

// Na versão instalada, o Inkbound não abre se for chamado com uma opção de depuração
// (ver debug-guard.ts). Na versão instalada, é a primeira coisa que o app faz: vem antes
// das configurações e dos livros. Quando recusa, o aviso já apareceu e o app.exit já
// fechou o app.
const refusedDebugLaunch = refuseDebugLaunch({
  isPackaged: app.isPackaged,
  argv: process.argv,
  hasSwitch: (name) => app.commandLine.hasSwitch(name),
  inspectorUrl: () => inspectorUrl(),
  closeInspector: () => closeInspector(),
  showErrorBox: (title, content) => dialog.showErrorBox(title, content),
  exit: (code) => app.exit(code)
})

// Cada abertura e cada fechamento ganham uma linha em aberturas.log (ver launch-log.ts),
// para descobrir o que aconteceu se o app parecer abrir mais de uma vez (ajuste AJ1).
const launchLog = join(app.getPath('userData'), LAUNCH_LOG_NAME)

// O Inkbound abre uma vez só. Se já estiver aberto, a segunda tentativa só traz
// a janela existente para frente e se encerra. Isso evita duas janelas editando
// o mesmo livro ao mesmo tempo, uma sobrescrevendo o trabalho da outra.
// (A versão de desenvolvimento e a instalada são contadas separadamente.)
if (refusedDebugLaunch) {
  // Nada a fazer: o app está fechando.
} else if (!app.requestSingleInstanceLock()) {
  noteLaunch(launchLog, LAUNCH_MESSAGES.passedOn)
  app.quit()
} else {
  noteLaunch(launchLog, LAUNCH_MESSAGES.stayed)
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0]
    noteLaunch(launchLog, win ? LAUNCH_MESSAGES.focused : LAUNCH_MESSAGES.beforeWindow)
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })
  app.on('will-quit', () => {
    noteLaunch(launchLog, LAUNCH_MESSAGES.closed)
    trimLaunchLog(launchLog)
  })
  app.whenReady().then(start)
}

function start(): void {
  applySecurity({ devServerUrl, rendererDir })

  const settingsPath = join(app.getPath('userData'), 'settings.json')
  const settings = loadSettings(settingsPath)
  initTheme(settings.theme)

  const libraryDir = resolveLibraryDir({
    isPackaged: app.isPackaged,
    hasDDrive: existsSync('D:\\'),
    homeDir: homedir()
  })

  // O menu padrão do Electron fica invisível, mas os atalhos dele continuam valendo:
  // Ctrl+R recarrega a tela e Ctrl+W fecha a janela. Para quem está escrevendo, isso
  // é um risco, então na versão de uso real o menu é removido. Em desenvolvimento ele
  // fica, porque dá acesso às ferramentas de desenvolvedor (Ctrl+Shift+I).
  if (app.isPackaged) Menu.setApplicationMenu(null)

  // O corretor gramatical fica ao lado da biblioteca (D:\Inkbound\Corretor), fora do app.
  // Ele só liga na primeira revisão e é desligado quando o app fecha.
  const grammarDir = join(dirname(libraryDir), 'Corretor')
  const grammar = new GrammarServer(grammarDir, realServerDeps(checkerPaths(grammarDir)))
  app.on('will-quit', () => grammar.stop())

  registerIpcHandlers({ libraryDir, settingsPath, settings, grammar })

  createWindow()
}

function createWindow(): void {
  const theme = currentTheme()

  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 600,
    // A janela aparece na hora, com a cor de fundo do tema (sem piscar em branco), e a
    // tela é desenhada logo depois. Antes ela esperava a tela ficar pronta escondida, e
    // aí, com o app ocupado na abertura, um clique a mais no ícone podia fechar o app que
    // estava abrindo: a trava de "uma instância só" do Electron fecha o app que parece
    // travado e não tem janela à vista (ajuste AJ1).
    show: true,
    backgroundColor: windowBackground(theme),
    title: 'Inkbound',
    // Ícone da janela e da barra de tarefas (gerado por "npm run icones").
    icon: appIcon,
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

  // Antes de fechar, a tela salva o texto aberto (ver close-guard.ts).
  guardWindowClose(win)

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

// No Windows, fechar a última janela encerra o app.
app.on('window-all-closed', () => app.quit())
