// Erros de armazenamento com um código, para que as telas possam mostrar
// a mensagem certa (ex.: "livro não encontrado" é diferente de "arquivo danificado").

export type StorageErrorCode =
  | 'not-found' // o arquivo do livro não existe (pasta movida? HD desconectado?)
  | 'already-exists' // tentativa de criar um livro onde já existe outro
  | 'corrupt' // o arquivo existe, mas está danificado ou não é um livro
  | 'too-new' // o arquivo foi gravado por uma versão mais nova do Inkbound
  | 'unavailable' // a pasta ou o disco não está acessível (ex.: HD externo desconectado)

export class StorageError extends Error {
  readonly code: StorageErrorCode

  constructor(code: StorageErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'StorageError'
    this.code = code
  }
}
