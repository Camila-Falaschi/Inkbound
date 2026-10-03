import type { InkboundApi } from '../../shared/api'

// Ensina ao TypeScript que window.inkbound existe (criado pelo preload).
declare global {
  interface Window {
    inkbound: InkboundApi
  }
}

export {}
