import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

// O electron-vite compila as três partes do app, cada uma para o seu ambiente:
//   main     → src/main/index.ts      (Node.js, o "backend")
//   preload  → src/preload/index.ts   (a ponte entre as duas)
//   renderer → src/renderer/index.html (React, as telas)
// O resultado vai para a pasta out/.
export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    plugins: [react()],
    build: {
      // Por padrão o Vite embute arquivos pequenos (< 4 KB) no CSS/JS como "data:".
      // Desligado para que tudo vire arquivo de verdade e respeite a CSP (font-src 'self').
      assetsInlineLimit: 0
    }
  }
})
