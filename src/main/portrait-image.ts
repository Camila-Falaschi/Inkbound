import { prepareImage } from './illustration-image'

// Reduzir a imagem escolhida para o retrato (D7), como as ilustrações e a capa: ela chega
// da tela como data URL. O retrato é pequeno: o lado maior fica com no máximo 512 px. PNG
// continua PNG (pode ter fundo transparente); o resto vira JPEG.

const MAX_SIDE = 512

/** A imagem pronta para guardar, ou null se o que chegou não é uma imagem que dê para ler. */
export function preparePortrait(dataUrl: unknown): { data: Uint8Array; type: string } | null {
  const prepared = prepareImage(dataUrl, MAX_SIDE, MAX_SIDE)
  return prepared && { data: prepared.image.data, type: prepared.image.type }
}
