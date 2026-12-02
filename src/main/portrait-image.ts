import { extname } from 'node:path'
import { nativeImage } from 'electron'

// Ler e reduzir a imagem escolhida para o retrato (D7), com o nativeImage do próprio
// Electron (sem biblioteca a mais). O retrato é pequeno: o lado maior fica com no
// máximo 512 px. PNG continua PNG (pode ter fundo transparente); o resto vira JPEG.

const MAX_SIDE = 512

/** Os tipos de arquivo que a janela de escolher mostra. */
export const PORTRAIT_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp']

/** A imagem pronta para guardar, ou null se o arquivo não é uma imagem que dê para ler. */
export function readPortrait(filePath: string): { data: Uint8Array; type: string } | null {
  const image = nativeImage.createFromPath(filePath)
  if (image.isEmpty()) return null
  const { width, height } = image.getSize()
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
  const small =
    scale < 1
      ? image.resize({ width: Math.round(width * scale), height: Math.round(height * scale), quality: 'best' })
      : image
  if (extname(filePath).toLowerCase() === '.png') return { data: new Uint8Array(small.toPNG()), type: 'image/png' }
  return { data: new Uint8Array(small.toJPEG(88)), type: 'image/jpeg' }
}
