import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const require = createRequire(import.meta.url)

/**
 * O pdfkit (o PDF da cópia legível) usa o unicode-properties, que lê o arquivo
 * "data.trie" (as propriedades de cada letra) da mesma pasta do programa, logo ao
 * abrir. Empacotado em out/main/index.js, ele procura em out/main/data.trie: este
 * plugin põe o arquivo lá (no build e no modo dev).
 */
function pdfkitDataFiles(): Plugin {
  return {
    name: 'inkbound-pdfkit-data',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'data.trie',
        source: readFileSync(require.resolve('unicode-properties/data.trie'))
      })
    }
  }
}

// O electron-vite compila as três partes do app, cada uma para o seu ambiente:
//   main     → src/main/index.ts      (Node.js, o "backend")
//   preload  → src/preload/index.ts   (a ponte entre as duas)
//   renderer → src/renderer/index.html (React, as telas)
// O resultado vai para a pasta out/.
export default defineConfig({
  main: {
    plugins: [pdfkitDataFiles()]
  },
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
