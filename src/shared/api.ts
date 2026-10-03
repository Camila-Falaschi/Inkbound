// Contrato entre as telas (renderer) e o processo principal (main).
// Tudo o que as telas podem pedir ao main aparece aqui, com tipos.
// O preload implementa esta interface; o renderer a enxerga em window.inkbound.

import type { BackupStatus, ChooseBackupDirResult, RunBackupResult } from './backup'
import type {
  BookInfo,
  BookOverviewResult,
  CreateBookResult,
  ListBooksResult,
  RestoreBookResult,
  RestoreSafetyCopyResult,
  SafetyCopyInfoResult,
  TrashBookResult,
  UpdateBookResult
} from './book'

export type Theme = 'light' | 'dark'

export interface InkboundApi {
  /** Alterna entre tema claro e escuro, salva a escolha e devolve o tema novo. */
  toggleTheme(): Promise<Theme>
  /** Pasta onde ficam os livros (em desenvolvimento, a pasta de teste). */
  getLibraryLocation(): Promise<string>
  /** Lista os livros da biblioteca (mais recentes primeiro). */
  listBooks(): Promise<ListBooksResult>
  /** Abre a Visão geral de um livro, pelo nome da pasta dele na biblioteca. */
  getBookOverview(folderName: string): Promise<BookOverviewResult>
  /** Cria um livro novo na biblioteca. Os dados são validados no processo principal. */
  createBook(info: BookInfo): Promise<CreateBookResult>
  /** Salva as informações de um livro (título, autor, gênero, idiomas, capa). */
  updateBook(folderName: string, info: BookInfo): Promise<UpdateBookResult>
  /** Move o livro para a lixeira do Inkbound. Devolve um "trashId" para desfazer. */
  trashBook(folderName: string): Promise<TrashBookResult>
  /** Traz um livro de volta da lixeira. */
  restoreBook(trashId: string): Promise<RestoreBookResult>
  /** Quantas cópias de segurança automáticas o livro tem. */
  getSafetyCopyInfo(folderName: string): Promise<SafetyCopyInfoResult>
  /** Troca o arquivo do livro pela cópia de segurança íntegra mais recente. */
  restoreSafetyCopy(folderName: string): Promise<RestoreSafetyCopyResult>

  /** Pasta de backup escolhida, último backup e se a pasta está acessível agora. */
  getBackupStatus(): Promise<BackupStatus>
  /** Abre a janela do Windows para escolher a pasta dos backups. */
  chooseBackupFolder(): Promise<ChooseBackupDirResult>
  /** Faz um backup da biblioteca inteira na pasta escolhida. */
  runBackup(): Promise<RunBackupResult>
}
