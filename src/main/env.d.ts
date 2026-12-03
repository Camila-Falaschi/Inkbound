// Ensina ao TypeScript que importar "arquivo.sql?raw" devolve o texto do arquivo
// (recurso do Vite, usado pelas migrações em src/main/storage/migrations).
declare module '*.sql?raw' {
  const sql: string
  export default sql
}

// Importar "arquivo?asset" devolve o caminho do arquivo no disco (recurso do
// electron-vite: ele copia o arquivo para out/ e acerta o caminho no dev e no
// app empacotado). Usado pelo ícone da janela.
declare module '*?asset' {
  const path: string
  export default path
}
