import { describe, expect, it } from 'vitest'
import { registerOpenText, saveOpenText } from './open-text'

describe('textos abertos', () => {
  it('sem editor aberto, não há o que salvar', async () => {
    expect(await saveOpenText()).toBe(true)
  })

  it('chama a função do editor registrado e devolve o resultado dela', async () => {
    const unregister = registerOpenText(async () => false)
    expect(await saveOpenText()).toBe(false)
    unregister()
    expect(await saveOpenText()).toBe(true)
  })

  it('lado a lado: salva os dois; se um falhar, o resultado é false', async () => {
    const saved: string[] = []
    const unregisterPt = registerOpenText(async () => {
      saved.push('pt')
      return true
    })
    const unregisterEn = registerOpenText(async () => {
      saved.push('en')
      return false
    })
    expect(await saveOpenText()).toBe(false)
    expect(saved.sort()).toEqual(['en', 'pt'])

    unregisterEn()
    expect(await saveOpenText()).toBe(true)
    unregisterPt()
  })

  it('o editor antigo, ao sair, não apaga o registro do editor novo', async () => {
    const unregisterOld = registerOpenText(async () => true)
    const unregisterNew = registerOpenText(async () => false)
    unregisterOld()
    expect(await saveOpenText()).toBe(false)
    unregisterNew()
  })
})
