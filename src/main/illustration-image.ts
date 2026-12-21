import { nativeImage, type NativeImage } from 'electron'
import type { PreparedImage } from './services/illustration-service'

// Reduzir a imagem de uma ilustração (D8a), com o nativeImage do próprio Electron. Ela
// chega da tela como data URL (o campo de arquivo da tela lê o arquivo escolhido). Fica
// com no máximo 2400 px no lado maior (boa para tela e impressão caseira), mais uma
// miniatura de até 480 px para a grade. PNG continua PNG; o resto vira JPEG.

const MAX_SIDE = 2400
const THUMB_SIDE = 480
/** O maior arquivo aceito antes de reduzir (o data URL que chega da tela). */
const MAX_INPUT_CHARS = 60 * 1024 * 1024

/** A imagem pronta para guardar, ou null se o que chegou não é uma imagem que dê para ler. */
export function prepareIllustration(dataUrl: unknown): PreparedImage | null {
  return prepareImage(dataUrl, MAX_SIDE, THUMB_SIDE)
}

/**
 * A imagem reduzida a "maxSide" no lado maior, mais uma versão menor ("thumbSide"), ou null
 * se o que chegou não é uma imagem que dê para ler. Serve também à imagem de capa
 * (main/cover-image.ts), com outra medida para a versão menor.
 */
export function prepareImage(dataUrl: unknown, maxSide: number, thumbSide: number): PreparedImage | null {
  if (typeof dataUrl !== 'string' || dataUrl.length > MAX_INPUT_CHARS || !dataUrl.startsWith('data:image/')) return null
  const image = nativeImage.createFromDataURL(dataUrl)
  if (image.isEmpty()) return null
  const png = dataUrl.startsWith('data:image/png')
  const full = shrink(image, maxSide)
  const { width, height } = full.getSize()
  return {
    image: { data: encode(full, png), type: png ? 'image/png' : 'image/jpeg', width, height },
    thumb: encode(shrink(image, thumbSide), png)
  }
}

function shrink(image: NativeImage, maxSide: number): NativeImage {
  const { width, height } = image.getSize()
  const scale = Math.min(1, maxSide / Math.max(width, height))
  return scale < 1 ? image.resize({ width: Math.round(width * scale), height: Math.round(height * scale), quality: 'best' }) : image
}

function encode(image: NativeImage, png: boolean): Uint8Array {
  return new Uint8Array(png ? image.toPNG() : image.toJPEG(88))
}
