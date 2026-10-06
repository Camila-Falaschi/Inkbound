import { rm } from 'node:fs/promises'

// Só para os testes: apaga a pasta temporária usada por um teste.
//
// No Windows, o antivírus pode segurar por alguns instantes um arquivo
// recém-criado (ex.: o SQLite que o teste acabou de fechar), e a remoção falha
// com "Permission denied" (EPERM/EBUSY). Com maxRetries, o Node tenta de novo,
// esperando um pouco mais a cada vez (100, 200, 300... ms; até 1,5 s no total).
//
// Tem que ser o rm assíncrono: no Node 24, o rmSync no Windows ignora as novas
// tentativas nesse erro e falha na hora.
export function removeTempDir(dir: string): Promise<void> {
  return rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
}
