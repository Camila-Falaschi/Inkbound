import { useLayoutEffect, useRef } from 'react'
import styles from './Menu.module.css'

// Menu flutuante com ações (ex.: Renomear, Mover para cima, Excluir).
// Usa o "popover" nativo do navegador, que já cuida do principal:
// fecha com Esc ou com um clique fora, e aparece por cima de tudo
// (não é cortado pela rolagem da sidebar).
//
// Uso: {menu && <Menu label="Ações do capítulo" at={menu.at} items={[...]} onClose={() => setMenu(null)} />}
// Quem abre guarda o estado; o menu avisa pelo onClose quando fechou.

export type MenuEntry =
  | {
      label: string
      onSelect: () => void
      disabled?: boolean
      /** Vermelho, para ações destrutivas (ex.: Excluir). */
      danger?: boolean
    }
  | 'separator'

interface MenuProps {
  /** Nome do menu para leitores de tela. */
  label: string
  /** Ponto da janela onde fica o canto superior esquerdo do menu. */
  at: { x: number; y: number }
  items: MenuEntry[]
  onClose: () => void
}

// Distância mínima entre o menu e as bordas da janela.
const MARGIN = 8

export function Menu({ label, at, items, onClose }: MenuProps) {
  const ref = useRef<HTMLDivElement>(null)

  // useLayoutEffect roda antes de a tela ser pintada: o menu já aparece no lugar certo.
  useLayoutEffect(() => {
    const menu = ref.current
    if (!menu) return
    const opener = document.activeElement as HTMLElement | null

    menu.showPopover()

    // Se o menu não couber à direita ou embaixo, ele é empurrado para dentro da janela.
    const { width, height } = menu.getBoundingClientRect()
    menu.style.left = `${Math.max(MARGIN, Math.min(at.x, window.innerWidth - width - MARGIN))}px`
    menu.style.top = `${Math.max(MARGIN, Math.min(at.y, window.innerHeight - height - MARGIN))}px`

    // O foco vai para a primeira ação, para dar para usar só com o teclado.
    menu.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()

    return () => {
      // Se o foco ainda estava no menu, volta para quem o abriu.
      const focusWasInside = menu.contains(document.activeElement)
      if (menu.matches(':popover-open')) menu.hidePopover()
      if (focusWasInside) opener?.focus()
    }
    // Só ao abrir: o menu é criado de novo a cada vez que abre.
  }, [])

  // Setas para cima e para baixo andam entre as ações.
  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = event.key === 'ArrowDown' ? index + 1 : index - 1
    buttons[(next + buttons.length) % buttons.length]?.focus()
  }

  return (
    <div
      ref={ref}
      popover="auto"
      role="menu"
      aria-label={label}
      className={styles.menu}
      onKeyDown={onKeyDown}
      // "toggle" avisa quando o navegador fechou o menu (Esc ou clique fora).
      onToggle={(event) => {
        if (event.newState === 'closed') onClose()
      }}
    >
      {items.map((item, index) =>
        item === 'separator' ? (
          <div key={`separator-${index}`} role="separator" className={styles.separator} />
        ) : (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            className={item.danger ? `${styles.item} ${styles.danger}` : styles.item}
            onClick={() => {
              onClose()
              item.onSelect()
            }}
          >
            {item.label}
          </button>
        )
      )}
    </div>
  )
}
