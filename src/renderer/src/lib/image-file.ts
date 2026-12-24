// Ler a imagem que ela escolheu num campo de arquivo: capa, contracapa, ilustração e
// retrato. O processo principal reduz e guarda, mas só sabe abrir PNG e JPEG; aqui, os
// outros tipos (WebP, GIF, BMP) viram PNG antes de ir.

/** Os tipos que a janela de escolher mostra. */
export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/bmp'

/** Maior arquivo aceito (o processo principal recebe a imagem inteira antes de reduzir). */
const MAX_FILE_BYTES = 40 * 1024 * 1024

/**
 * O tipo que vai direto para o processo principal, pelos primeiros bytes do arquivo; null =
 * precisa virar PNG. O nome não basta: uma imagem baixada da internet como "foto.jpg" pode
 * ser WebP por dentro.
 */
export function directImageType(head: Uint8Array): 'image/png' | 'image/jpeg' | null {
  if ([0x89, 0x50, 0x4e, 0x47].every((byte, index) => head[index] === byte)) return 'image/png'
  if ([0xff, 0xd8, 0xff].every((byte, index) => head[index] === byte)) return 'image/jpeg'
  return null
}

/**
 * O arquivo como data URL, em PNG ou JPEG. A imagem é aberta aqui antes: um arquivo
 * estragado já avisa na hora. O erro traz a frase para mostrar a ela.
 */
export async function readImageFile(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new Error('Imagem grande demais (o limite é 40 MB).')
  try {
    const type = directImageType(new Uint8Array(await file.slice(0, 8).arrayBuffer()))
    const dataUrl = await toDataUrl(type ? new Blob([file], { type }) : file)
    const picture = new Image()
    picture.src = dataUrl
    await picture.decode()
    return type ? dataUrl : toPng(picture)
  } catch (error) {
    console.warn('[inkbound] imagem não lida:', error)
    throw new Error('Não foi possível ler essa imagem.')
  }
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function toPng(picture: HTMLImageElement): string {
  const canvas = document.createElement('canvas')
  canvas.width = picture.naturalWidth
  canvas.height = picture.naturalHeight
  const context = canvas.getContext('2d')
  if (!context || canvas.width === 0 || canvas.height === 0) throw new Error('imagem vazia')
  context.drawImage(picture, 0, 0)
  return canvas.toDataURL('image/png')
}
