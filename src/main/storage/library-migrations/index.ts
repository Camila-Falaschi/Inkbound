import type { Migration } from '../migrate'
// "?raw" é um recurso do Vite: importa o conteúdo do arquivo como texto (ver migrations/index.ts).
import library from './001_library.sql?raw'
import moods from './002_moods.sql?raw'

// Migrações do banco da biblioteca (Story Seeds e Commonplace), em ordem.
// São separadas das do livro: cada arquivo tem a própria versão.
// Para mudar o banco: criar 003_....sql e acrescentar uma linha aqui.
// Uma migração já usada NUNCA é editada.
export const LIBRARY_MIGRATIONS: readonly Migration[] = [
  { version: 1, name: '001_library', sql: library },
  { version: 2, name: '002_moods', sql: moods }
]
