import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ILLUSTRATION_DISPLAYS,
  illustrationName,
  type Illustration,
  type IllustrationInput
} from '../../../../shared/illustrations'
import { CloseIcon, PlusIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { LANGUAGE_NAMES } from '../../lib/format'
import { useDraftSaver, type SaveStatus } from '../../lib/useDraftSaver'
import { useNavigation } from '../../navigation/NavigationProvider'
import type { BookRoute } from '../../navigation/routes'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { useStructure } from '../manuscript/StructureProvider'
import { referenceTargets, type ReferenceTarget } from '../references/targets'
import { cardLabel, DISPLAY_LABELS, inBookOrder, moveBefore, placeLabel } from './illustrations'
import styles from './IllustrationsScreen.module.css'

// Tela "Ilustrações" do livro (D8a; design: Illustrations.dc.html). À esquerda, a grade
// com as imagens na ordem do livro (arrastar muda a ordem no mesmo lugar); à direita, o
// painel da escolhida: nome, jeito de mostrar, legenda de cada idioma, onde fica e a
// prévia da página. "Adicionar ilustração" abre a janela do Windows (pelo campo de
// arquivo da tela); a imagem é reduzida no main e guardada dentro do livro.

type IllustrationsRoute = Extract<BookRoute, { view: 'illustrations' }>

type ListState = { status: 'loading' } | { status: 'ok'; illustrations: Illustration[] } | { status: 'failed'; message: string }

export function IllustrationsScreen({ route }: { route: IllustrationsRoute }) {
  const { folderName, state: bookState } = useOpenBook()
  const structure = useStructure()
  const { replace } = useNavigation()
  const showToast = useToast()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [adding, setAdding] = useState(false)
  const [dragging, setDragging] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const saver = useDraftSaver<Illustration>(
    (draft) => window.inkbound.saveIllustration(folderName, draft.id, toInput(draft)),
    'Não foi possível salvar a ilustração.'
  )

  useEffect(() => {
    let current = true
    void window.inkbound
      .listIllustrations(folderName)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (current) setList(result)
      })
    return () => {
      current = false
    }
  }, [folderName])

  const nodes = structure.state.status === 'ok' ? structure.state.nodes : null
  const targets = useMemo(() => (nodes ? referenceTargets(nodes) : []), [nodes])

  const put = useCallback((illustration: Illustration) => {
    setList((previous) => {
      if (previous.status !== 'ok') return previous
      const exists = previous.illustrations.some((item) => item.id === illustration.id)
      return {
        status: 'ok',
        illustrations: exists
          ? previous.illustrations.map((item) => (item.id === illustration.id ? illustration : item))
          : [...previous.illustrations, illustration]
      }
    })
  }, [])

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />

  const illustrations = list.status === 'ok' ? inBookOrder(list.illustrations, targets) : []
  const selected = illustrations.find((item) => item.id === route.illustrationId) ?? null

  function select(id: string | undefined) {
    void saver.flush()
    replace({ ...route, illustrationId: id })
  }

  // Mudando de lugar, ela vai para o fim do lugar novo (a mesma regra do main).
  function change(previous: Illustration, next: Illustration) {
    const placed =
      next.afterId === previous.afterId
        ? next
        : {
            ...next,
            position:
              Math.max(-1, ...illustrations.filter((item) => item.afterId === next.afterId).map((item) => item.position)) + 1
          }
    put(placed)
    saver.change(placed)
  }

  // O campo de arquivo leu a imagem escolhida: ela vai para o main (que reduz e guarda).
  async function addFile(file: File) {
    setAdding(true)
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(file)
      })
      const result = await window.inkbound.addIllustration(folderName, dataUrl, file.name.replace(/\.[^.]+$/, ''))
      if (result.status === 'failed') {
        showToast(`Não foi possível guardar a imagem. ${result.message}`, { tone: 'error' })
        return
      }
      put(result.illustration)
      replace({ ...route, illustrationId: result.illustration.id })
    } catch (error) {
      showToast(`Não foi possível ler a imagem. ${String(error)}`, { tone: 'error' })
    } finally {
      setAdding(false)
    }
  }

  async function trash(illustration: Illustration) {
    await saver.flush()
    const result = await window.inkbound
      .trashIllustration(folderName, illustration.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir a ilustração. ${result.message}`, { tone: 'error' })
      return
    }
    setList((previous) =>
      previous.status === 'ok'
        ? { status: 'ok', illustrations: previous.illustrations.filter((item) => item.id !== illustration.id) }
        : previous
    )
    replace({ ...route, illustrationId: undefined })
    showToast(`“${illustrationName(illustration)}” foi para a lixeira.`, {
      action: {
        label: 'Desfazer',
        onClick: () =>
          void window.inkbound
            .restoreIllustration(folderName, illustration.id, result.deletedAt)
            .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
            .then((undone) => {
              if (undone.status !== 'restored') {
                showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
                return
              }
              put(illustration)
              replace({ ...route, illustrationId: illustration.id })
            })
      }
    })
  }

  async function reorder(draggedId: string, targetId: string) {
    const order = moveBefore(illustrations, draggedId, targetId)
    if (!order) return
    await saver.flush()
    setList((previous) =>
      previous.status === 'ok'
        ? {
            status: 'ok',
            illustrations: previous.illustrations.map((item) => {
              const position = order.ids.indexOf(item.id)
              return position >= 0 ? { ...item, position } : item
            })
          }
        : previous
    )
    const result = await window.inkbound
      .reorderIllustrations(folderName, order.afterId, order.ids)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') showToast(`Não foi possível mudar a ordem. ${result.message}`, { tone: 'error' })
    else setList({ status: 'ok', illustrations: result.illustrations })
  }

  const count = illustrations.length

  return (
    <div className={styles.screen} data-panel={selected ? 'open' : undefined}>
      <div className={styles.main}>
        <header className={styles.header}>
          <h1 className={styles.title}>Ilustrações</h1>
          <p className={styles.subtitle}>
            {count === 0
              ? 'Imagens colocadas no livro, depois de um capítulo ou cena.'
              : `${count} ${count === 1 ? 'imagem no livro' : 'imagens no livro'} · arraste para mudar a ordem no mesmo lugar`}
          </p>
        </header>

        {list.status === 'failed' && <p className={styles.error}>Não foi possível ler as ilustrações. {list.message}</p>}

        <div className={styles.grid}>
          {illustrations.map((illustration) => (
            <button
              key={illustration.id}
              type="button"
              className={styles.card}
              aria-pressed={illustration.id === selected?.id}
              data-dragging={dragging === illustration.id || undefined}
              draggable
              onDragStart={(event) => {
                setDragging(illustration.id)
                event.dataTransfer.effectAllowed = 'move'
                event.dataTransfer.setData('text/plain', illustrationName(illustration))
              }}
              onDragOver={(event) => {
                const dragged = illustrations.find((item) => item.id === dragging)
                if (dragged && dragged.id !== illustration.id && dragged.afterId === illustration.afterId) event.preventDefault()
              }}
              onDrop={(event) => {
                event.preventDefault()
                if (dragging) void reorder(dragging, illustration.id)
                setDragging(null)
              }}
              onDragEnd={() => setDragging(null)}
              onClick={() => select(illustration.id)}
            >
              <span className={styles.thumbBox}>
                <img className={styles.thumb} src={illustration.thumb} alt="" draggable={false} />
              </span>
              <span className={styles.cardText}>
                <span className={styles.cardName}>{illustrationName(illustration)}</span>
                <span className={styles.cardPlace}>{cardLabel(illustration, targets)}</span>
              </span>
            </button>
          ))}
          <button
            type="button"
            className={styles.add}
            disabled={adding}
            onClick={() => fileInput.current?.click()}
          >
            <PlusIcon size={18} />
            {adding ? 'Guardando…' : 'Adicionar ilustração'}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
            hidden
            aria-label="Arquivo da ilustração"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = '' // escolher o mesmo arquivo de novo também conta
              if (file) void addFile(file)
            }}
          />
        </div>
      </div>

      {selected && (
        <IllustrationPanel
          key={selected.id}
          illustration={selected}
          targets={targets}
          languages={structure.languages}
          status={saver.status}
          onChange={(next) => change(selected, next)}
          onClose={() => select(undefined)}
          onTrash={() => void trash(selected)}
        />
      )}
    </div>
  )
}

interface PanelProps {
  illustration: Illustration
  targets: ReferenceTarget[]
  languages: string[]
  status: SaveStatus
  onChange(next: Illustration): void
  onClose(): void
  onTrash(): void
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'Salvo',
  saving: 'Salvando…',
  failed: 'Não foi possível salvar'
}

/** O painel da ilustração escolhida (o "Add Illustration" do design), salvo sozinho. */
function IllustrationPanel({ illustration, targets, languages, status, onChange, onClose, onTrash }: PanelProps) {
  const set = (changes: Partial<Illustration>) => onChange({ ...illustration, ...changes })
  const firstCaption = illustration.captions[languages[0] as keyof typeof illustration.captions] ?? ''

  return (
    <aside
      aria-label="Ilustração"
      className={styles.panel}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
        }
      }}
    >
      <div className={styles.panelHead}>
        <span className={styles.panelLabel}>Ilustração</span>
        <button type="button" className={styles.close} aria-label="Fechar o painel" onClick={onClose}>
          <CloseIcon size={14} />
        </button>
      </div>

      <div className={styles.fileRow}>
        <img className={styles.fileThumb} src={illustration.thumb} alt="" />
        <span className={styles.fileInfo}>
          {illustration.width} × {illustration.height} · guardada dentro do livro
        </span>
      </div>

      <label className={styles.field}>
        <span>Nome</span>
        <input
          value={illustration.name}
          maxLength={300}
          placeholder="Ex.: Mapa de Arken"
          onChange={(event) => set({ name: event.target.value })}
        />
      </label>

      <fieldset className={styles.displays}>
        <legend>Mostrar</legend>
        {ILLUSTRATION_DISPLAYS.map((display) => (
          <label key={display} className={styles.display}>
            <input
              type="radio"
              name="display"
              checked={illustration.display === display}
              onChange={() => set({ display })}
            />
            {DISPLAY_LABELS[display]}
          </label>
        ))}
      </fieldset>

      {languages.map((language) => (
        <label key={language} className={styles.field}>
          <span>Legenda em {LANGUAGE_NAMES[language as keyof typeof LANGUAGE_NAMES] ?? language}</span>
          <input
            value={illustration.captions[language as keyof typeof illustration.captions] ?? ''}
            maxLength={500}
            placeholder={illustration.display === 'caption' ? 'A legenda embaixo da imagem' : 'Só aparece com "Com legenda"'}
            onChange={(event) => set({ captions: { ...illustration.captions, [language]: event.target.value } })}
          />
        </label>
      ))}

      <label className={styles.field}>
        <span>Colocar</span>
        <select
          value={illustration.afterId ?? ''}
          onChange={(event) => set({ afterId: event.target.value || null })}
        >
          <option value="">No começo do livro</option>
          {targets.map((target) => (
            <option key={target.id} value={target.id}>
              Depois do {target.label}
            </option>
          ))}
          {illustration.afterId !== null && !targets.some((target) => target.id === illustration.afterId) && (
            <option value={illustration.afterId}>{placeLabel(illustration.afterId, targets)}</option>
          )}
        </select>
      </label>

      {/* A prévia da página (do design: "como vai aparecer no livro"), sem texto de verdade. */}
      <div className={styles.previewBox}>
        <span className={styles.previewLabel}>Prévia: como fica no livro</span>
        <div className={styles.page} data-display={illustration.display}>
          {illustration.display !== 'full' && <span className={styles.lines} aria-hidden="true" />}
          <img className={styles.pageImage} src={illustration.thumb} alt="" />
          {illustration.display === 'caption' && <span className={styles.pageCaption}>{firstCaption || 'A legenda'}</span>}
          {illustration.display === 'centered' && <span className={styles.lines} aria-hidden="true" />}
        </div>
      </div>

      <div className={styles.spacer} />
      <div className={styles.panelFoot}>
        <span className={styles.status} data-status={status} role="status">
          {STATUS_TEXT[status]}
        </span>
        <button type="button" className={styles.trash} onClick={onTrash}>
          Excluir ilustração
        </button>
      </div>
    </aside>
  )
}

function toInput(illustration: Illustration): IllustrationInput {
  const { name, display, afterId, captions } = illustration
  return { name, display, afterId, captions }
}
