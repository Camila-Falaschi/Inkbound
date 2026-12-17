// A ordem do quadro (2026-12-17, a pedido dela): cada vez que ela entra no Stories Board
// as quests aparecem embaralhadas, para as das outras páginas também aparecerem na
// primeira. Enquanto ela está no quadro, na tela de uma quest ou no conto dela (a
// "visita"), a ordem fica parada: abrir uma quest e voltar não mexe nos avisos, e ← e →
// na tela da quest seguem a mesma ordem. Ao sair para outra tela, a ordem é esquecida
// (App.tsx chama forgetBoardOrder), e a próxima visita embaralha de novo.
//
// A ordem mora aqui, fora do React, porque o quadro e a tela da quest são telas
// diferentes e precisam da mesma.

let order: string[] | null = null

/** Embaralha (Fisher–Yates). "random" é trocável nos testes. */
export function shuffled<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

/**
 * As quests na ordem desta visita. Na primeira chamada da visita, embaralha. Depois, uma
 * quest que não estava na ordem (pregada agora) entra na frente, para ela aparecer na
 * primeira página; uma excluída some da tela, mas guarda o lugar (o Desfazer a devolve
 * para onde estava).
 */
export function arrangeBoard<T extends { id: string }>(seeds: readonly T[], random: () => number = Math.random): T[] {
  if (order === null) {
    order = shuffled(
      seeds.map((seed) => seed.id),
      random
    )
  } else {
    const known = new Set(order)
    const added = seeds.filter((seed) => !known.has(seed.id)).map((seed) => seed.id)
    if (added.length > 0) order = [...added.reverse(), ...order]
  }
  const place = new Map(order.map((id, index) => [id, index]))
  return [...seeds].sort((a, b) => place.get(a.id)! - place.get(b.id)!)
}

/** Fim da visita: a próxima vez que o quadro abrir, ele embaralha de novo. */
export function forgetBoardOrder(): void {
  order = null
}

/** As telas da visita ao quadro: nelas a ordem fica parada. */
export const BOARD_ROUTES: readonly string[] = ['seeds', 'seed-reading', 'seed-story']
