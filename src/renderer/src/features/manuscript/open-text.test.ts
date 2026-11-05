import { describe, expect, it } from 'vitest'
import type { SliceJSON } from '../brainstorm/selection'
import {
  afterPendingSaves,
  insertIntoManuscript,
  registerManuscriptInserter,
  registerOpenText,
  saveOpenText,
  trackSave
} from './open-text'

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

/** Uma promessa que só termina quando o teste manda. */
function controlled<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('salvamentos em andamento', () => {
  it('sem salvamento em andamento, a leitura segue na hora', async () => {
    await expect(afterPendingSaves()).resolves.toBeUndefined()
  })

  it('a leitura espera o salvamento que já começou', async () => {
    const saving = controlled<boolean>()
    trackSave(saving.promise)
    const order: string[] = []
    const reading = afterPendingSaves().then(() => order.push('leu'))

    await Promise.resolve() // dá a vez: a leitura ainda não pode ter seguido
    order.push('salvou')
    saving.resolve(true)
    await reading
    expect(order).toEqual(['salvou', 'leu'])
  })

  it('um salvamento que falhou não trava nem derruba a leitura', async () => {
    const saving = controlled<boolean>()
    trackSave(saving.promise)
    const reading = afterPendingSaves()
    saving.reject(new Error('disco cheio'))
    await expect(reading).resolves.toBeUndefined()
    // E ele sai da lista: a próxima leitura não espera mais por ele.
    await expect(afterPendingSaves()).resolves.toBeUndefined()
  })

  it('não espera um salvamento que começou depois da leitura', async () => {
    const before = controlled<boolean>()
    trackSave(before.promise)
    const reading = afterPendingSaves()

    const after = controlled<boolean>() // ex.: a outra coluna do lado a lado, com a pessoa digitando
    trackSave(after.promise)
    before.resolve(true)
    await expect(reading).resolves.toBeUndefined()
    after.resolve(true)
  })
})

describe('trazer um trecho para o manuscrito', () => {
  const slice: SliceJSON = { content: [{ type: 'text', text: 'janela aberta' }] }

  it('sem manuscrito aberto, não há onde pôr o trecho', () => {
    expect(insertIntoManuscript(slice)).toBeNull()
  })

  it('entrega o trecho para a folha registrada e devolve o desfazer dela', () => {
    const received: SliceJSON[] = []
    const unregister = registerManuscriptInserter((piece) => {
      received.push(piece)
      return () => true
    })
    const undo = insertIntoManuscript(slice)
    expect(received).toEqual([slice])
    expect(undo?.()).toBe(true)
    unregister()
    expect(insertIntoManuscript(slice)).toBeNull()
  })

  it('a folha antiga, ao sair, não apaga o registro da folha nova', () => {
    const received: string[] = []
    const unregisterOld = registerManuscriptInserter(() => {
      received.push('antiga')
      return () => false
    })
    const unregisterNew = registerManuscriptInserter(() => {
      received.push('nova')
      return () => false
    })
    unregisterOld()
    expect(insertIntoManuscript(slice)).not.toBeNull()
    expect(received).toEqual(['nova'])
    unregisterNew()
  })
})
