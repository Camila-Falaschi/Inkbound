import { useLayoutEffect, useState } from 'react'
import { booksPerRow } from './shelves'

/**
 * Quantos livros cabem por fileira na largura atual das estantes. Mede de novo
 * sempre que a área muda de tamanho (janela maior ou menor). O useLayoutEffect
 * mede antes de a tela ser desenhada, então as fileiras já aparecem certas.
 */
export function useBooksPerRow(element: HTMLElement | null): number {
  const [perRow, setPerRow] = useState(1)

  useLayoutEffect(() => {
    if (!element) return
    const measure = () => setPerRow(booksPerRow(element.clientWidth))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])

  return perRow
}
