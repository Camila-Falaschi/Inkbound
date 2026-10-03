/// <reference types="vite/client" />
import type { InkboundApi } from '../../shared/api'

// Ensina ao TypeScript que window.inkbound existe (criado pelo preload).
// A referência ao vite/client acima ensina os imports de .css e .module.css.
declare global {
  interface Window {
    inkbound: InkboundApi
  }
}

export {}
