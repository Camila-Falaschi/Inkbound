import { describe, expect, it } from 'vitest'
import { directImageType } from './image-file'

const bytes = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0))

describe('directImageType', () => {
  it('PNG e JPEG vão direto, pelo conteúdo do arquivo', () => {
    expect(directImageType(bytes('\x89PNG\r\n\x1a\n'))).toBe('image/png')
    expect(directImageType(bytes('\xff\xd8\xff\xe0\x00\x10JF'))).toBe('image/jpeg')
  })

  it('WebP, GIF, BMP e o que não é imagem precisam virar PNG', () => {
    for (const head of ['RIFF\x10\x00\x00\x00', 'GIF89a\x00\x00', 'BM\x36\x00\x00\x00\x00\x00', 'texto', '']) {
      expect(directImageType(bytes(head))).toBeNull()
    }
  })
})
