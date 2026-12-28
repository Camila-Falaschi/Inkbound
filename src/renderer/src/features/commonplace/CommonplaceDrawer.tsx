import { SeparatedText } from '../../components/SeparatedText'
import { useState } from 'react'
import type { Fragment } from '../../../../shared/library-data'
import { CloseIcon, CommonplaceIcon, GripIcon, SearchIcon } from '../../components/icons'
import { PanelToggle } from '../../components/PanelToggle'
import { useToast } from '../../components/Toast'
import { insertIntoOpenText } from '../manuscript/open-text'
import { useStructure } from '../manuscript/StructureProvider'
import { filterFragments, fragmentDragHtml, fragmentSlice } from './drawer'
import { useFragments } from './useFragments'
import styles from './CommonplaceDrawer.module.css'

// A gaveta do Commonplace nos editores (design: SeedTaken.dc.html, coluna da
// direita): a busca e os fragmentos, os mais novos primeiro. Arrastar um cartão até
// o texto solta o fragmento onde ele cair; "Inserir" põe no cursor (ou no fim, se
// a pessoa ainda não clicou no texto). Entra só o texto do fragmento (ver drawer.ts).
// O texto recebe o fragmento pelo editor aberto (ver useInsertTarget).
// Aparece no manuscrito (ManuscriptScreen), um de cada vez com o Brainstorm ao lado e
// com o lado a lado dos idiomas. (Até o AJ20 aparecia também no conto de uma quest.)

/** Botão "Commonplace" na barra do manuscrito: mostra ou esconde a gaveta ao lado do texto. */
export function CommonplaceToggle() {
  const { commonplaceOpen, setCommonplaceOpen } = useStructure()
  return (
    <PanelToggle
      icon={<CommonplaceIcon size={14} />}
      label="Commonplace"
      pressed={commonplaceOpen}
      titles={{ on: 'Fechar o Commonplace', off: 'Ver os fragmentos do Commonplace, para pôr no texto' }}
      onToggle={() => setCommonplaceOpen(!commonplaceOpen)}
    />
  )
}

interface CommonplaceDrawerProps {
  onClose(): void
  /** Classe a mais (ex.: o lugar da gaveta numa grade). */
  className?: string
}

export function CommonplaceDrawer({ onClose, className }: CommonplaceDrawerProps) {
  const { list } = useFragments()
  const [query, setQuery] = useState('')
  const showToast = useToast()

  function insert(fragment: Fragment) {
    if (!insertIntoOpenText(fragmentSlice(fragment))) {
      showToast('Abra um texto para inserir o fragmento.', { tone: 'error' })
    }
  }

  let content: React.ReactNode = null // carregando: é rápido
  if (list.status === 'failed') {
    content = (
      <p className={styles.error} role="alert">
        Não foi possível ler o Commonplace. {list.message}
      </p>
    )
  } else if (list.status === 'ok') {
    const shown = filterFragments(list.fragments, query)
    if (list.fragments.length === 0) {
      content = <p className={styles.note}>O Commonplace ainda está vazio.</p>
    } else if (shown.length === 0) {
      content = <p className={styles.note}>Nenhum fragmento com “{query.trim()}”.</p>
    } else {
      content = (
        <ul className={styles.list}>
          {shown.map((fragment) => (
            <DrawerCard key={fragment.id} fragment={fragment} onInsert={() => insert(fragment)} />
          ))}
        </ul>
      )
    }
  }

  return (
    <aside className={className ? `${styles.drawer} ${className}` : styles.drawer} aria-label="Commonplace">
      <div className={styles.header}>
        <span className={styles.title}>Commonplace</span>
        <button
          type="button"
          className={styles.close}
          aria-label="Fechar o Commonplace"
          title="Fechar o Commonplace"
          onClick={onClose}
        >
          <CloseIcon size={12} />
        </button>
      </div>
      <label className={styles.search}>
        <SearchIcon />
        <input
          type="search"
          value={query}
          placeholder="Buscar fragmentos"
          aria-label="Buscar fragmentos"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <span className={styles.hint}>Arraste um fragmento para a página</span>
      <div className={styles.scroll}>{content}</div>
    </aside>
  )
}

/**
 * Um fragmento na gaveta. O cartão inteiro se arrasta: ele leva o texto (e o HTML,
 * com as quebras de linha), e o editor põe onde ele cair. "Inserir" aparece com o
 * mouse em cima ou com Tab.
 */
function DrawerCard({ fragment, onInsert }: { fragment: Fragment; onInsert(): void }) {
  return (
    <li
      className={styles.card}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'copy'
        event.dataTransfer.setData('text/plain', fragment.text)
        event.dataTransfer.setData('text/html', fragmentDragHtml(fragment))
      }}
    >
      <span className={styles.grip} aria-hidden="true">
        <GripIcon />
      </span>
      <span className={styles.body}>
        {fragment.title && <span className={styles.extra}>{fragment.title}</span>}
        <span className={fragment.kind === 'word' ? styles.word : styles.text}>
          <SeparatedText text={fragment.text} />
        </span>
        {/* Para ver; não vai para o texto. */}
        {fragment.kind === 'word' && fragment.meaning && <span className={styles.extra}>{fragment.meaning}</span>}
        {fragment.kind === 'quote' && fragment.source && <span className={styles.extra}>— {fragment.source}</span>}
      </span>
      <button type="button" className={styles.insert} onClick={onInsert} title="Pôr no texto, onde está o cursor">
        Inserir
      </button>
    </li>
  )
}
