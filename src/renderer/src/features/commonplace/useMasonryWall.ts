import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { MAX_COLUMNS, MIN_COLUMN_WIDTH, WALL_GAP, assignColumns, columnCount, columnWidth, stackColumns } from './masonry'

// Põe os cartões do mural em colunas sem buracos (ajuste 17; as contas ficam em masonry.ts).
//
// Os cartões continuam todos dentro do mesmo mural, na ordem de sempre (os mais novos
// primeiro: é a ordem do Tab e do leitor de tela). Só a posição na tela é calculada: cada
// cartão fica "solto" (position: absolute) no lugar da coluna dele. Por isso um cartão
// nunca é recriado ao mudar de coluna, e uma edição aberta não se perde.
//
// Quando as colunas mudam: quando a lista de cartões à vista muda (um novo, um excluído,
// o filtro) ou a largura do mural muda. Quando um cartão só cresce ou encolhe (selecionado,
// em edição, a letra carregou), as colunas ficam e só os de baixo dele andam.

interface Memory {
  width: number
  items: HTMLElement[]
  columns: number[]
}

/**
 * Devolve o ref do mural. Os filhos dele (os cartões) são medidos e posicionados aqui.
 * As Notas do livro usam o mesmo mural, com até 4 colunas (ajuste 32); o Commonplace, com
 * colunas mais largas e mais espaço (ajuste 42).
 */
export function useMasonryWall<T extends HTMLElement>(maxColumns = MAX_COLUMNS, gap = WALL_GAP, minWidth = MIN_COLUMN_WIDTH) {
  const wallRef = useRef<T | null>(null)
  const memory = useRef<Memory>({ width: -1, items: [], columns: [] })
  const observer = useRef<ResizeObserver | null>(null)
  const observed = useRef(new Set<Element>())
  const frame = useRef(0)

  // Os cartões (e o mural) que o ResizeObserver acompanha: os que estão à vista agora.
  const syncObserved = useCallback((items: HTMLElement[]) => {
    const resize = observer.current
    const wall = wallRef.current
    if (!resize || !wall) return
    const current = new Set<Element>([wall, ...items])
    for (const el of observed.current) if (!current.has(el)) resize.unobserve(el)
    // border-box: a mesma medida da conta (offsetHeight, com a borda e o espaço de dentro).
    for (const el of current) if (!observed.current.has(el)) resize.observe(el, { box: 'border-box' })
    observed.current = current
  }, [])

  const layout = useCallback(() => {
    const wall = wallRef.current
    if (!wall) return
    const width = wall.clientWidth
    const columns = columnCount(width, maxColumns, gap, minWidth)
    const cardWidth = `${columnWidth(width, columns, gap)}px`
    // Os cartões escondidos pelo filtro ficam montados, mas fora da conta.
    const items = [...wall.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !el.hidden)

    // Primeiro todas as larguras, depois todas as alturas: a página recalcula uma vez só.
    for (const el of items) if (el.style.width !== cardWidth) el.style.width = cardWidth
    const heights = items.map((el) => el.offsetHeight)

    const previous = memory.current
    const sameCards = previous.width === width && sameList(previous.items, items)
    const assignment = sameCards ? previous.columns : assignColumns(heights, columns, gap)
    memory.current = { width, items, columns: assignment }

    const { tops, height } = stackColumns(heights, assignment, columns, gap)
    const step = columnWidth(width, columns, gap) + gap
    items.forEach((el, index) => {
      const transform = `translate(${(assignment[index] ?? 0) * step}px, ${tops[index] ?? 0}px)`
      if (el.style.transform !== transform) el.style.transform = transform
    })
    const wallHeight = `${height}px`
    if (wall.style.height !== wallHeight) wall.style.height = wallHeight
    wall.dataset['masonry'] = ''

    syncObserved(items)
  }, [syncObserved, maxColumns, gap, minWidth])

  // Uma mudança de tamanho (a janela, um cartão que cresceu) refaz a conta no quadro
  // seguinte da tela. Esperar o quadro evita o aviso de "ResizeObserver loop" do navegador:
  // a conta muda a altura do mural, e o mural também é observado.
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const resize = new ResizeObserver(() => {
      if (frame.current) return
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        layout()
      })
    })
    observer.current = resize
    layout()
    return () => {
      resize.disconnect()
      observer.current = null
      observed.current = new Set()
      cancelAnimationFrame(frame.current)
      frame.current = 0
    }
  }, [layout])

  // A cada vez que o mural é desenhado de novo (lista, filtro), a conta roda antes de a tela
  // aparecer: os cartões já surgem no lugar certo.
  useLayoutEffect(() => {
    layout()
  })

  return wallRef
}

function sameList(a: readonly HTMLElement[], b: readonly HTMLElement[]): boolean {
  return a.length === b.length && a.every((el, index) => el === b[index])
}
