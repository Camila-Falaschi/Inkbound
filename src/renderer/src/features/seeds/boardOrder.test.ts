import { afterEach, describe, expect, it } from 'vitest'
import { arrangeBoard, forgetBoardOrder, shuffled } from './boardOrder'

const quests = (...ids: string[]) => ids.map((id) => ({ id }))
const ids = (list: { id: string }[]) => list.map((item) => item.id)

// Um "random" previsível: sempre o mesmo número (0 = troca cada item com o primeiro).
const always = (value: number) => () => value

afterEach(() => forgetBoardOrder())

describe('a ordem do quadro', () => {
  it('embaralhar não perde nem repete ninguém', () => {
    const result = shuffled(['a', 'b', 'c', 'd', 'e'])
    expect([...result].sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(shuffled(['a', 'b', 'c'], always(0))).toEqual(['b', 'c', 'a'])
  })

  it('cada visita embaralha uma vez; dentro dela a ordem fica parada', () => {
    const first = ids(arrangeBoard(quests('a', 'b', 'c'), always(0)))
    expect(first).toEqual(['b', 'c', 'a'])
    // Outra chamada na mesma visita (voltar de uma quest): a mesma ordem, mesmo com outro random.
    expect(ids(arrangeBoard(quests('a', 'b', 'c'), always(0.99)))).toEqual(first)
    // Nova visita: embaralha de novo.
    forgetBoardOrder()
    expect(ids(arrangeBoard(quests('a', 'b', 'c'), always(0.99)))).toEqual(['a', 'b', 'c'])
  })

  it('uma quest pregada agora entra na frente', () => {
    arrangeBoard(quests('a', 'b', 'c'), always(0)) // b, c, a
    expect(ids(arrangeBoard(quests('a', 'b', 'c', 'd')))).toEqual(['d', 'b', 'c', 'a'])
  })

  it('a excluída some, e o Desfazer a devolve para o mesmo lugar', () => {
    arrangeBoard(quests('a', 'b', 'c'), always(0)) // b, c, a
    expect(ids(arrangeBoard(quests('a', 'b')))).toEqual(['b', 'a'])
    expect(ids(arrangeBoard(quests('a', 'b', 'c')))).toEqual(['b', 'c', 'a'])
  })
})
