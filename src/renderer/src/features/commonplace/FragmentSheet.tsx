import { useLayoutEffect, useRef, useState } from 'react'
import type { Fragment, FragmentInput, Tag } from '../../../../shared/library-data'
import { ChevronIcon, ChevronLeftIcon, CloseIcon, SeedIcon, ShuffleIcon, TrashIcon } from '../../components/icons'
import { SeparatedText } from '../../components/SeparatedText'
import { formatDayMonth } from '../../lib/format'
import { fragmentLabel, fragmentLook } from './filters'
import { FragmentEditor } from './FragmentEditor'
import styles from './FragmentSheet.module.css'

// Um fragmento aberto grande, numa folha por cima do mural (ajuste 41; antes havia uma tela
// só de leitura, numa aba). Mostra os mesmos fragmentos do mural, com o filtro dele e na
// mesma ordem; a lista é circular. "Outro" sorteia um.
// Teclado: ← e → passam de fragmento; Esc fecha. Clicar fora também fecha.
// É o <dialog> do navegador, como a nota aberta: prende o Tab dentro e escurece o fundo.

interface FragmentSheetProps {
  fragment: Fragment
  /** Os fragmentos à vista no mural, na ordem dele (o aberto está entre eles). */
  visible: Fragment[]
  tags: Tag[]
  /** O filtro do mural em palavras: "tudo", "Poemas"... */
  filterLabel: string
  /** Passa para outro fragmento. */
  onShow(id: string): void
  onEdit(input: FragmentInput): Promise<boolean>
  onCreateTag(name: string): Promise<Tag | null>
  onTrash(): void
  onPinAsSeed(): void
  onClose(): void
}

export function FragmentSheet(props: FragmentSheetProps) {
  const { fragment, visible, tags, filterLabel, onShow, onEdit, onCreateTag, onTrash, onPinAsSeed, onClose } = props
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const [editing, setEditing] = useState(false)
  const total = visible.length
  const index = visible.findIndex((item) => item.id === fragment.id)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    // O foco começa no texto (e não num botão): as setas do teclado para cima e para baixo
    // já rolam um fragmento comprido.
    pageRef.current?.focus()
    return () => dialog.close()
  }, [])

  // Outro fragmento começa do alto.
  useLayoutEffect(() => {
    if (pageRef.current) pageRef.current.scrollTop = 0
  }, [fragment.id])

  // Anda "step" posições, dando a volta nas pontas (circular).
  function go(step: number) {
    if (total < 2) return
    onShow(visible[(index + step + total) % total]!.id)
  }

  function onKeyDown(event: React.KeyboardEvent) {
    // Alt+← é o "voltar" do app inteiro (NavigationProvider): aqui não mexe.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key === 'ArrowLeft') go(-1)
    else if (event.key === 'ArrowRight') go(1)
    else return
    event.preventDefault()
  }

  return (
    <>
      <dialog
        ref={dialogRef}
        className={styles.sheet}
        aria-label="Fragmento aberto"
        onKeyDown={onKeyDown}
        // Esc: quem fecha é a tela, que também tira o fragmento da rota.
        onCancel={(event) => {
          event.preventDefault()
          onClose()
        }}
        // Se o navegador fechar mesmo assim, a tela fica sabendo.
        onClose={() => {
          if (!dialogRef.current?.open) onClose()
        }}
        // O fundo escuro conta como o próprio <dialog>. No apertar do botão, e não no
        // clique: selecionar texto e soltar fora não fecha.
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
      >
        <div className={styles.body}>
          <header className={styles.head}>
            <span className={styles.position} aria-live="polite">
              {index + 1} de {total} · {filterLabel}
            </span>
            <button type="button" className={styles.close} aria-label="Fechar o fragmento" title="Fechar (Esc)" onClick={onClose}>
              <CloseIcon size={13} />
            </button>
          </header>

          <div ref={pageRef} className={styles.page} tabIndex={-1}>
            <FragmentPaper fragment={fragment} tags={tags} />
          </div>

          <footer className={styles.foot}>
            <div className={styles.group}>
              <button type="button" className={styles.pinAsSeed} onClick={onPinAsSeed}>
                <SeedIcon size={13} />
                Guardar como quest
              </button>
              <button type="button" className={styles.action} onClick={() => setEditing(true)}>
                Editar
              </button>
              <button type="button" className={styles.action} onClick={onTrash}>
                <TrashIcon size={13} />
                Excluir
              </button>
            </div>
            {/* Com um fragmento só, não há para onde ir. */}
            {total > 1 && (
              <div className={styles.group}>
                <button type="button" className={styles.round} aria-label="Fragmento anterior" title="Anterior (←)" onClick={() => go(-1)}>
                  <ChevronLeftIcon />
                </button>
                {/* Um sorteado, sempre diferente do atual. */}
                <button
                  type="button"
                  className={styles.action}
                  title="Sortear outro fragmento"
                  onClick={() => go(1 + Math.floor(Math.random() * (total - 1)))}
                >
                  <ShuffleIcon />
                  Outro
                </button>
                <button type="button" className={styles.round} aria-label="Próximo fragmento" title="Próximo (→)" onClick={() => go(1)}>
                  <ChevronIcon size={16} />
                </button>
              </div>
            )}
          </footer>
        </div>
      </dialog>
      {/* Fora da folha: as teclas do formulário (← →, Esc) não chegam a ela. */}
      {editing && (
        <FragmentEditor
          fragment={fragment}
          tags={tags}
          onCreateTag={onCreateTag}
          onSave={onEdit}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  )
}

// O fragmento: as tags (ou o tipo) em maiúsculas, o título, o texto e, embaixo, a fonte (citação) e a data.
// A palavra vem com o significado embaixo.
function FragmentPaper({ fragment, tags }: { fragment: Fragment; tags: Tag[] }) {
  const source = fragment.kind === 'quote' ? fragment.source : ''
  const meta = [source, formatDayMonth(fragment.createdAt)].filter((part) => part !== '').join(' · ')

  return (
    <figure className={styles.paper}>
      <div>
        <span className={styles.kind}>{fragmentLabel(fragment, tags)}</span>
        {fragment.title && <h2 className={styles.title}>{fragment.title}</h2>}
        <blockquote className={styles.text} data-look={fragmentLook(fragment, tags)}>
          {fragment.kind === 'word' ? (
            <>
              <span className={styles.word}>
                <SeparatedText text={fragment.text} />
              </span>
              {fragment.meaning && <span className={styles.meaning}>{fragment.meaning}</span>}
            </>
          ) : (
            <SeparatedText text={fragment.text} />
          )}
        </blockquote>
      </div>
      <figcaption className={styles.meta}>{meta}</figcaption>
    </figure>
  )
}
