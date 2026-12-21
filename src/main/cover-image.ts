import { prepareImage } from './illustration-image'
import type { StoredCoverImage } from './repositories/cover-image-repo'

// Reduzir a imagem de capa ou de contracapa (ajuste 24), com o nativeImage do Electron,
// como as ilustrações: no máximo 2400 px no lado maior (para o PDF), mais uma versão de
// até 720 px para as telas (a capa da Visão geral e da prévia, com folga para telas com
// zoom). PNG continua PNG; o resto vira JPEG.

const MAX_SIDE = 2400
const SCREEN_SIDE = 720

/** A imagem pronta para guardar, ou null se o que chegou não é uma imagem que dê para ler. */
export function prepareCoverImage(dataUrl: unknown): StoredCoverImage | null {
  return prepareImage(dataUrl, MAX_SIDE, SCREEN_SIDE)
}
