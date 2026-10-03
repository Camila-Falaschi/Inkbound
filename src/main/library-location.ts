import { win32 } from 'node:path'

// Onde fica a biblioteca (a pasta com um subpasta por livro).
//
// Regra mais importante: em desenvolvimento, o app usa SEMPRE "Livros-teste".
// Assim, um erro numa versão em andamento nunca encosta no livro de verdade.
//
// Local padrão: no HD D:, como combinado. Se o computador não tiver D:
// (ex.: um PC novo), usa a pasta do usuário. Nunca "Documentos", que neste
// PC é sincronizada com o OneDrive.

export interface LocationFacts {
  /** true na versão empacotada (uso real); false em "npm run dev". */
  isPackaged: boolean
  hasDDrive: boolean
  /** Pasta do usuário, ex.: C:\Users\camil */
  homeDir: string
}

export function resolveLibraryDir(facts: LocationFacts): string {
  const base = facts.hasDDrive ? 'D:\\Inkbound' : win32.join(facts.homeDir, 'Inkbound')
  return win32.join(base, facts.isPackaged ? 'Livros' : 'Livros-teste')
}
