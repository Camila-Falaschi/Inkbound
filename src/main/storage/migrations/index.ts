import type { Migration } from '../migrate'
// "?raw" é um recurso do Vite: importa o conteúdo do arquivo como texto.
// Assim o SQL fica num arquivo .sql de verdade (com destaque de sintaxe no editor)
// e mesmo assim vai embutido no app compilado.
import init from './001_init.sql?raw'

// Todas as migrações do arquivo de livro, em ordem.
// Para mudar o banco: criar 002_....sql e acrescentar uma linha aqui.
export const MIGRATIONS: readonly Migration[] = [{ version: 1, name: '001_init', sql: init }]
