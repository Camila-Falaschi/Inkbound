// Contrato entre as telas (renderer) e o processo principal (main).
// Tudo o que as telas podem pedir ao main aparece aqui, com tipos.
// O preload implementa esta interface; o renderer a enxerga em window.inkbound.

import type { BookInfo, BookOverviewResult, CreateBookResult, ListBooksResult } from './book'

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
}
