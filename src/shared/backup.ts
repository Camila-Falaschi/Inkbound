// Tipos do backup manual, usados pelos dois lados (telas e processo principal).

export interface BackupStatus {
  /** Pasta escolhida para os backups, ou null se ainda não foi escolhida. */
  backupDir: string | null
  /** Último backup que deu certo (ISO 8601), ou null. */
  lastBackupAt: string | null
  /** A pasta existe agora? (false, por exemplo, com o HD externo desconectado) */
  available: boolean
  /** A pasta fica no mesmo disco dos livros? Aí o backup não protege contra o disco falhar. */
  sameDiskAsLibrary: boolean
}

export interface BackupReport {
  /** Nome da pasta do backup, ex.: "Inkbound 2026-10-03 16h45". */
  folderName: string
  path: string
  books: number
  /** Livros danificados, copiados como estavam (para nada se perder). */
  copiedAsIs: string[]
  /** Livros copiados sem a cópia em Markdown, porque ela falhou (o livro em si foi copiado). */
  markdownFailed: string[]
  /** Livros (e "Story Seeds e Commonplace") sem a cópia legível em "Para ler", porque ela falhou. */
  readableFailed: string[]
  bytes: number
  createdAt: string
}

export type ChooseBackupDirResult =
  | { status: 'chosen'; backup: BackupStatus }
  | { status: 'cancelled' }
  | { status: 'invalid'; message: string }

export type RunBackupResult =
  | { status: 'done'; report: BackupReport }
  | { status: 'no-folder' } // ainda não foi escolhida uma pasta
  | { status: 'unavailable'; message: string } // pasta/HD inacessível
  | { status: 'failed'; message: string }
