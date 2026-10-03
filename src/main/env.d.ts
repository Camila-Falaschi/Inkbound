// Ensina ao TypeScript que importar "arquivo.sql?raw" devolve o texto do arquivo
// (recurso do Vite, usado pelas migrações em src/main/storage/migrations).
declare module '*.sql?raw' {
  const sql: string
  export default sql
}
