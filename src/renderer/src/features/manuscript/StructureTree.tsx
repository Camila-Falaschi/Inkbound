import { useEffect, useId, useRef, useState } from 'react'
import type { ItemKind, StructureNode } from '../../../../shared/manuscript'
import { ChevronIcon, MoreIcon, PlusIcon } from '../../components/icons'
import { Menu, type MenuEntry } from '../../components/Menu'
import { formatNumber } from '../../lib/format'
import { defaultLabel, findPath, itemLabel, siblingPlace, soleScene } from '../../lib/structure'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { useStructure } from './StructureProvider'
import styles from './StructureTree.module.css'

// Árvore ESTRUTURA da sidebar do livro (design: Main.dc.html / ManuscriptDark.dc.html).
// - Clicar numa parte ou capítulo abre/fecha; clicar numa cena abre a cena no Manuscrito.
// - Cenas são opcionais: capítulo com uma cena só aparece sem ela (texto corrido),
//   e clicar nele abre o texto. A partir da segunda cena, as cenas aparecem.
// - Renomear: duplo clique, F2 ou "Renomear" no menu do item.
// - Menu do item: botão ⋯ (aparece com o mouse em cima) ou clique com o botão direito.
// - Arrastar para mudar de lugar fica para depois; por enquanto, "Mover para cima/baixo".

type Point = { x: number; y: number }

// Qual menu está aberto: o do botão "+" ou o de um item (pelo id).
type OpenMenu = { key: string; at: Point }
const ADD_MENU = 'add'

const KIND_NAMES: Record<ItemKind, string> = { part: 'parte', chapter: 'capítulo', scene: 'cena' }

// Recuo à esquerda, como no design: parte 10 px; capítulo dentro de parte 22 px;
// cena 20 px a mais que o capítulo dela (a bolinha fica alinhada ao texto do capítulo).
const ROOT_INDENT = 10
const childIndent = (parentIndent: number, child: StructureNode) =>
  parentIndent + (child.kind === 'scene' ? 20 : 12)

export function StructureTree() {
  const structure = useStructure()
  const { state, currentSceneId } = structure
  const [menu, setMenu] = useState<OpenMenu | null>(null)
  const headingId = useId()

  // Clicar no botão de um menu aberto fecha o menu; em outro, troca de menu.
  function toggleMenu(key: string, at: Point) {
    setMenu((current) => (current?.key === key ? null : { key, at }))
  }

  // Fecha só o menu "key": um aviso atrasado de um menu antigo não fecha o novo.
  function closeMenu(key: string) {
    setMenu((current) => (current?.key === key ? null : current))
  }

  const nodes = state.status === 'ok' ? state.nodes : []

  // Menu do "+": cria no lugar da cena aberta (a parte e o capítulo dela).
  function addMenuItems(): MenuEntry[] {
    const path = currentSceneId ? findPath(nodes, currentSceneId) : null
    const part = path?.find((node) => node.kind === 'part') ?? null
    const chapter = path?.find((node) => node.kind === 'chapter') ?? null
    return [
      {
        label: part ? `Novo capítulo em ${itemLabel(part)}` : 'Novo capítulo',
        onSelect: () => void structure.addChapter(part?.id ?? null)
      },
      {
        label: chapter ? `Nova cena em ${itemLabel(chapter)}` : 'Nova cena',
        disabled: !chapter, // sem cena aberta, não há capítulo atual
        onSelect: () => chapter && void structure.addScene(chapter.id)
      },
      'separator',
      { label: 'Nova parte', onSelect: () => void structure.addPart() }
    ]
  }

  function itemMenuItems(node: StructureNode): MenuEntry[] {
    const place = siblingPlace(nodes, node.id)
    const entries: MenuEntry[] = [{ label: 'Renomear', onSelect: () => structure.startRename(node.id) }]
    if (node.kind === 'part') {
      entries.push({ label: 'Novo capítulo nesta parte', onSelect: () => void structure.addChapter(node.id) })
    }
    if (node.kind === 'chapter') {
      entries.push({ label: 'Nova cena neste capítulo', onSelect: () => void structure.addScene(node.id) })
    }
    entries.push(
      'separator',
      { label: 'Mover para cima', disabled: place?.isFirst ?? true, onSelect: () => void structure.move(node.id, 'up') },
      {
        label: 'Mover para baixo',
        disabled: place?.isLast ?? true,
        onSelect: () => void structure.move(node.id, 'down')
      },
      'separator',
      { label: `Excluir ${KIND_NAMES[node.kind]}`, danger: true, onSelect: () => void structure.trash(node) }
    )
    return entries
  }

  function renderMenu(open: OpenMenu) {
    if (open.key === ADD_MENU) {
      return (
        <Menu
          key={open.key}
          label="Adicionar à estrutura"
          at={open.at}
          items={addMenuItems()}
          onClose={() => closeMenu(open.key)}
        />
      )
    }
    const node = findPath(nodes, open.key)?.at(-1)
    if (!node) return null // o item sumiu (ex.: foi excluído)
    return (
      <Menu
        key={open.key}
        label={`Ações: ${itemLabel(node)}`}
        at={open.at}
        items={itemMenuItems(node)}
        onClose={() => closeMenu(open.key)}
      />
    )
  }

  let content: React.ReactNode = null // carregando: é rápido, evita piscar uma mensagem
  if (state.status === 'failed') {
    content = <p className={styles.message}>Não foi possível ler a estrutura. {state.message}</p>
  } else if (state.status === 'ok' && nodes.length === 0) {
    content = (
      <p className={styles.message}>
        Nenhum capítulo ainda.{' '}
        <button type="button" className={styles.inlineLink} onClick={() => void structure.addChapter(null)}>
          Criar o primeiro
        </button>
      </p>
    )
  } else if (state.status === 'ok') {
    content = (
      <ul className={styles.tree}>
        {nodes.map((node) => (
          <TreeItem
            key={node.id}
            node={node}
            indent={ROOT_INDENT}
            openMenuKey={menu?.key ?? null}
            onToggleMenu={toggleMenu}
          />
        ))}
      </ul>
    )
  }

  return (
    <section aria-labelledby={headingId} className={styles.structure}>
      <div className={styles.header}>
        <h2 id={headingId} className={styles.heading}>
          ESTRUTURA
        </h2>
        <button
          type="button"
          className={styles.addButton}
          aria-label="Adicionar capítulo, cena ou parte"
          title="Adicionar capítulo, cena ou parte"
          aria-haspopup="menu"
          aria-expanded={menu?.key === ADD_MENU}
          disabled={state.status !== 'ok'}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            toggleMenu(ADD_MENU, { x: rect.left, y: rect.bottom + 4 })
          }}
        >
          <PlusIcon size={14} />
        </button>
      </div>
      {content}
      {menu && renderMenu(menu)}
    </section>
  )
}

interface TreeItemProps {
  node: StructureNode
  /** Recuo à esquerda, em px. */
  indent: number
  openMenuKey: string | null
  onToggleMenu(key: string, at: Point): void
}

function TreeItem({ node, indent, openMenuKey, onToggleMenu }: TreeItemProps) {
  const structure = useStructure()
  const { navigate } = useNavigation()
  const { folderName } = useOpenBook()
  const buttonRef = useRef<HTMLButtonElement>(null)

  const isScene = node.kind === 'scene'
  // Cena que esta linha abre: a própria cena, ou a cena escondida do capítulo.
  // null = parte ou capítulo com 0 ou 2+ cenas, que abrem e fecham.
  const textId = isScene ? node.id : (soleScene(node)?.id ?? null)
  const isOpen = textId === null && structure.expanded.has(node.id)
  const isCurrent = textId !== null && structure.currentSceneId === textId
  const isRenaming = structure.renamingId === node.id
  const menuOpen = openMenuKey === node.id
  const label = itemLabel(node)

  // Quando termina de renomear com o teclado, o foco volta para a linha
  // (em vez de se perder). Se a pessoa clicou em outro lugar, o foco fica lá.
  const wasRenaming = useRef(false)
  useEffect(() => {
    if (wasRenaming.current && !isRenaming && document.activeElement === document.body) {
      buttonRef.current?.focus()
    }
    wasRenaming.current = isRenaming
  }, [isRenaming])

  function activate() {
    if (textId) navigate({ name: 'book', folderName, view: 'manuscript', sceneId: textId })
    else structure.toggleExpanded(node.id)
  }

  // Cena: bolinha. Capítulo sem cenas à vista: um espaço do tamanho da seta,
  // para o nome ficar alinhado com o dos outros capítulos. O resto: a seta.
  const marker = isScene ? (
    <span className={styles.dot} />
  ) : textId ? (
    <span className={styles.noChevron} />
  ) : (
    <span className={styles.chevron} data-open={isOpen}>
      <ChevronIcon />
    </span>
  )

  return (
    <li>
      <div
        className={`${styles.row} ${styles[node.kind]}`}
        style={{ '--indent': `${indent}px` } as React.CSSProperties}
        data-current={isCurrent || undefined}
        data-menu-open={menuOpen || undefined}
        onContextMenu={(event) => {
          event.preventDefault()
          // Pelo teclado (tecla Menu ou Shift+F10) não há posição do mouse: usa a da linha.
          const fromKeyboard = event.clientX === 0 && event.clientY === 0
          const rect = event.currentTarget.getBoundingClientRect()
          onToggleMenu(node.id, fromKeyboard ? { x: rect.left + 24, y: rect.bottom } : { x: event.clientX, y: event.clientY })
        }}
      >
        {isRenaming ? (
          <span className={styles.rowMain}>
            {marker}
            <RenameInput node={node} />
          </span>
        ) : (
          <button
            ref={buttonRef}
            type="button"
            className={styles.rowMain}
            aria-expanded={textId ? undefined : isOpen}
            aria-current={isCurrent ? 'page' : undefined}
            title={label}
            onClick={activate}
            onDoubleClick={() => structure.startRename(node.id)}
            onKeyDown={(event) => {
              if (event.key === 'F2') {
                event.preventDefault()
                structure.startRename(node.id)
              }
            }}
          >
            {marker}
            <span className={styles.label}>{label}</span>
            {/* Palavras: só capítulos e cenas (como no design), e só quando já há texto. */}
            {node.kind !== 'part' && node.wordCount > 0 && (
              <span className={styles.count}>{formatNumber(node.wordCount)}</span>
            )}
          </button>
        )}
        {!isRenaming && (
          <button
            type="button"
            className={styles.more}
            aria-label={`Ações: ${label}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect()
              onToggleMenu(node.id, { x: rect.left, y: rect.bottom + 4 })
            }}
          >
            <MoreIcon />
          </button>
        )}
      </div>

      {isOpen &&
        (node.children.length > 0 ? (
          <ul className={styles.children}>
            {node.children.map((child) => (
              <TreeItem
                key={child.id}
                node={child}
                indent={childIndent(indent, child)}
                openMenuKey={openMenuKey}
                onToggleMenu={onToggleMenu}
              />
            ))}
          </ul>
        ) : (
          <p className={styles.emptyHint} style={{ '--indent': `${indent + 20}px` } as React.CSSProperties}>
            {node.kind === 'part' ? 'Nenhum capítulo nesta parte' : 'Nenhuma cena neste capítulo'}
          </p>
        ))}
    </li>
  )
}

// Campo para editar o título, no lugar do nome do item.
// Enter ou clicar fora grava; Esc desiste. Vazio = volta ao nome padrão ("Capítulo 3").
function RenameInput({ node }: { node: StructureNode }) {
  const structure = useStructure()
  const finished = useRef(false) // Enter e o "blur" logo depois não podem gravar duas vezes

  function finish(save: boolean, value: string) {
    if (finished.current) return
    finished.current = true
    if (save && value.trim() !== node.title) void structure.rename(node.id, value)
    else structure.stopRename()
  }

  return (
    <input
      className={styles.renameInput}
      defaultValue={node.title}
      placeholder={defaultLabel(node)}
      aria-label={`Título de ${itemLabel(node)}`}
      autoFocus
      onFocus={(event) => event.currentTarget.select()}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          finish(true, event.currentTarget.value)
        } else if (event.key === 'Escape') {
          event.preventDefault()
          finish(false, '')
        }
      }}
      onBlur={(event) => finish(true, event.currentTarget.value)}
    />
  )
}
