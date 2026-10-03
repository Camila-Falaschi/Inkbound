import { describe, expect, it } from 'vitest'
import { resolveLibraryDir } from './library-location'

const homeDir = 'C:\\Users\\camil'

describe('resolveLibraryDir', () => {
  it('uso real: biblioteca no D:', () => {
    expect(resolveLibraryDir({ isPackaged: true, hasDDrive: true, homeDir })).toBe('D:\\Inkbound\\Livros')
  })

  it('desenvolvimento: sempre a pasta de teste, nunca a biblioteca real', () => {
    expect(resolveLibraryDir({ isPackaged: false, hasDDrive: true, homeDir })).toBe(
      'D:\\Inkbound\\Livros-teste'
    )
    expect(resolveLibraryDir({ isPackaged: false, hasDDrive: false, homeDir })).toBe(
      'C:\\Users\\camil\\Inkbound\\Livros-teste'
    )
  })

  it('computador sem D: usa a pasta do usuário, fora de Documentos/OneDrive', () => {
    const dir = resolveLibraryDir({ isPackaged: true, hasDDrive: false, homeDir })
    expect(dir).toBe('C:\\Users\\camil\\Inkbound\\Livros')
    expect(dir).not.toMatch(/OneDrive|Documentos|Documents/)
  })
})
