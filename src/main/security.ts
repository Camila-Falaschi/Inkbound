import { app, session } from 'electron'
import { isAllowedRequest, type NetworkPolicy } from './network-policy'

// Aplica as proteções que valem para o app inteiro.
// Chamado uma única vez, antes de abrir a primeira janela.
export function applySecurity(policy: NetworkPolicy): void {
  const ses = session.defaultSession

  // 1. Rede: toda requisição passa por aqui antes de sair do app.
  //    O que não for do próprio app é cancelado (ver network-policy.ts).
  ses.webRequest.onBeforeRequest((details, callback) => {
    const allowed = isAllowedRequest(details.url, policy)
    if (!allowed) console.warn(`[inkbound] requisição bloqueada: ${details.url}`)
    callback({ cancel: !allowed })
  })

  // 2. Permissões do navegador (câmera, microfone, localização, notificações...):
  //    o app não precisa de nenhuma, então todas são negadas.
  ses.setPermissionRequestHandler((_webContents, permission, callback) => {
    console.warn(`[inkbound] permissão negada: ${permission}`)
    callback(false)
  })
  ses.setPermissionCheckHandler(() => false)

  // 3. Navegação: a janela nunca troca de página nem abre janelas novas.
  //    Isso impede, por exemplo, que um link colado no texto abra um site aqui dentro.
  //    Um link clicado numa inspiração abre no navegador dela ("links:open" em ipc.ts).
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-navigate', (event) => event.preventDefault())
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  })
}
