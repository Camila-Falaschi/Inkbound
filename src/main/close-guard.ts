import { ipcMain, type BrowserWindow, type IpcMainEvent } from 'electron'

// Fechar a janela sem perder texto.
//
// Quando a pessoa fecha a janela (X, Alt+F4, Ctrl+W), o fechamento é segurado
// e a tela recebe o aviso "app:close-requested". Ela salva o texto aberto e
// responde em "app:close-answer":
//   - "close": pode fechar (salvou, ou a pessoa escolheu fechar sem salvar);
//   - "stay": não fecha (o salvamento falhou e a tela está perguntando o que fazer).
//
// Se a tela não responder em 10 s (travou, por exemplo), a janela fecha assim
// mesmo: salvar leva milissegundos, e um app que não fecha seria pior.
const ANSWER_TIMEOUT_MS = 10_000

export function guardWindowClose(win: BrowserWindow): void {
  let canClose = false
  let timeout: NodeJS.Timeout | null = null

  function stopWaiting() {
    if (timeout) clearTimeout(timeout)
    timeout = null
  }

  function closeNow() {
    stopWaiting()
    canClose = true
    win.close()
  }

  win.on('close', (event) => {
    if (canClose) return
    event.preventDefault()
    win.webContents.send('app:close-requested')
    timeout ??= setTimeout(() => {
      console.error('[inkbound] a tela não respondeu ao pedido de fechar; fechando assim mesmo.')
      closeNow()
    }, ANSWER_TIMEOUT_MS)
  })

  // Se a tela parou de existir (travou e foi encerrada), não há o que salvar por ela.
  win.webContents.on('render-process-gone', () => {
    canClose = true
  })

  function onAnswer(event: IpcMainEvent, answer: unknown) {
    if (event.sender !== win.webContents) return
    if (answer === 'close') closeNow()
    else if (answer === 'stay') stopWaiting() // a pessoa decide com calma; o relógio para
  }
  ipcMain.on('app:close-answer', onAnswer)
  win.on('closed', () => ipcMain.removeListener('app:close-answer', onAnswer))
}
