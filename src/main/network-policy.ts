import { pathToFileURL } from 'node:url'

// Regra de privacidade: o app só pode carregar o que é dele mesmo.
// Esta função não depende do Electron, então dá para testá-la com o Vitest.
// Quem a aplica de verdade a cada requisição é o security.ts.

export interface NetworkPolicy {
  /** Endereço do servidor do Vite (ex.: http://localhost:5173). Só existe em desenvolvimento. */
  devServerUrl?: string
  /** Pasta com os arquivos das telas (out/renderer) na versão empacotada. */
  rendererDir: string
}

// Conteúdo gerado dentro da própria página ou ferramentas internas do Chromium.
// Nenhum desses sai do computador.
const INTERNAL_PROTOCOLS = new Set(['data:', 'blob:', 'devtools:'])

export function isAllowedRequest(rawUrl: string, policy: NetworkPolicy): boolean {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return false
  }

  if (INTERNAL_PROTOCOLS.has(url.protocol)) return true

  // Arquivos locais: só os que estão dentro da pasta das telas.
  if (url.protocol === 'file:') {
    let base = pathToFileURL(policy.rendererDir).href
    if (!base.endsWith('/')) base += '/'
    return url.href.startsWith(base)
  }

  // Em desenvolvimento: o servidor do Vite na própria máquina (http)
  // e o canal de atualização automática das telas (ws).
  if (policy.devServerUrl) {
    const dev = new URL(policy.devServerUrl)
    const isDevServer = url.host === dev.host // host inclui a porta
    if (isDevServer && (url.protocol === 'http:' || url.protocol === 'ws:')) return true
  }

  // Todo o resto (http, https, ws, ftp...) é bloqueado.
  return false
}
