// Contrato entre as telas (renderer) e o processo principal (main).
// Tudo o que as telas podem pedir ao main aparece aqui, com tipos.
// O preload implementa esta interface; o renderer a enxerga em window.inkbound.

export interface SqliteCheck {
  ok: boolean
  detail: string
}

// TEMPORÁRIO (passo 1): resultado do teste de compatibilidade desta máquina.
export interface Diagnostics {
  versions: {
    electron: string
    chrome: string
    node: string
  }
  sqlite: SqliteCheck
}

export interface InkboundApi {
  getDiagnostics(): Promise<Diagnostics>
}
