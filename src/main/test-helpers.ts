import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { PdfFonts } from './services/pdf-export'

// Só para os testes: as fontes do PDF direto da pasta do projeto (no app, elas
// vêm de pdf-fonts.ts, que o electron-vite copia junto com o programa).
const FONTS_DIR = join(process.cwd(), 'src', 'main', 'fonts')
export const TEST_PDF_FONTS: PdfFonts = {
  regular: join(FONTS_DIR, 'Literata-Regular.ttf'),
  italic: join(FONTS_DIR, 'Literata-Italic.ttf'),
  bold: join(FONTS_DIR, 'Literata-Bold.ttf'),
  boldItalic: join(FONTS_DIR, 'Literata-BoldItalic.ttf')
}

// Só para os testes: apaga a pasta temporária usada por um teste.
//
// No Windows, o antivírus pode segurar por alguns instantes um arquivo
// recém-criado (ex.: o SQLite que o teste acabou de fechar), e a remoção falha
// com "Permission denied" (EPERM/EBUSY). Com maxRetries, o Node tenta de novo,
// esperando um pouco mais a cada vez (100, 200, 300... ms; até 1,5 s no total).
//
// Tem que ser o rm assíncrono: no Node 24, o rmSync no Windows ignora as novas
// tentativas nesse erro e falha na hora.
export function removeTempDir(dir: string): Promise<void> {
  return rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
}
