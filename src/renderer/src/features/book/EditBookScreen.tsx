import { useRef, useState } from 'react'
import { COVER_SIDES, type BookInfo, type CoverImages, type CoverSide } from '../../../../shared/book'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useLibrary } from '../library/LibraryProvider'
import { BookForm, type FormOutcome } from './BookForm'
import styles from './EditBookScreen.module.css'
import { useOpenBook } from './OpenBookProvider'
import { BookUnavailable } from './OverviewScreen'

// Editar as informações do livro e, daqui, excluí-lo (mover para a lixeira).
export function EditBookScreen() {
  const { folderName, state, reload } = useOpenBook()
  const library = useLibrary()
  const { navigate, back, canGoBack, reset } = useNavigation()
  const showToast = useToast()

  const [confirmingTrash, setConfirmingTrash] = useState(false)
  const [trashing, setTrashing] = useState(false)
  // As imagens de capa que o livro tem agora, como esta tela as mandou (ajuste 24). Se o
  // Salvar parar no meio (título vazio, por exemplo), o próximo não manda de novo o que já foi.
  const sentImages = useRef<CoverImages | null>(null)
  const imagesChanged = useRef(false)

  if (state.status === 'loading') return null
  if (state.status === 'failed') return <BookUnavailable message={state.message} />

  const book = state.overview.book
  const coverImages = state.overview.coverImages

  // Sair desta tela volta para a Visão geral.
  function leave() {
    if (canGoBack) back()
    else navigate({ name: 'book', folderName, view: 'overview' })
  }

  function cancel() {
    // Um Salvar que parou no meio pode já ter guardado uma imagem: a Visão geral mostra.
    if (imagesChanged.current) void Promise.all([reload(), library.reload()])
    leave()
  }

  async function save(info: BookInfo, images: CoverImages): Promise<FormOutcome> {
    // Primeiro as imagens: se uma não der para ler, nada mais muda e ela pode tentar outra.
    const removed: { side: CoverSide; removedAt: string }[] = []
    for (const side of COVER_SIDES) {
      const sent = sentImages.current ?? coverImages
      const chosen = images[side]
      if (chosen === sent[side]) continue
      const result = chosen
        ? await window.inkbound.setCoverImage(folderName, side, chosen)
        : await window.inkbound.removeCoverImage(folderName, side)
      if (result.status === 'failed') {
        const which = side === 'front' ? 'A imagem da capa' : 'A imagem da contracapa'
        return { status: 'failed', message: `${which}: ${result.message}` }
      }
      if (result.status === 'removed') removed.push({ side, removedAt: result.removedAt })
      sentImages.current = { ...withoutSide(sent, side), ...(chosen ? { [side]: chosen } : {}) }
      imagesChanged.current = true
    }

    const result = await window.inkbound.updateBook(folderName, info)
    if (result.status !== 'saved') return result

    // O livro aberto e a estante mostram as informações novas.
    await Promise.all([reload(), library.reload()])
    if (removed.length > 0) {
      const what =
        removed.length === 2
          ? 'As imagens da capa e da contracapa saíram.'
          : removed[0]?.side === 'front'
            ? 'A imagem da capa saiu.'
            : 'A contracapa saiu.'
      showToast(`Informações salvas. ${what}`, {
        action: { label: 'Desfazer', onClick: () => void undoRemove(removed) }
      })
    } else {
      showToast('Informações salvas.')
    }
    leave()
    return { status: 'done' }
  }

  // Traz de volta as imagens que o Salvar tirou. Roda depois que esta tela já saiu.
  async function undoRemove(removed: { side: CoverSide; removedAt: string }[]) {
    for (const { side, removedAt } of removed) {
      const result = await window.inkbound.restoreCoverImage(folderName, side, removedAt)
      if (result.status === 'failed') {
        showToast(`Não foi possível desfazer. ${result.message}`, { tone: 'error' })
        break
      }
    }
    await Promise.all([reload(), library.reload()])
    showToast(removed.length === 2 ? 'As imagens voltaram.' : 'A imagem voltou.')
  }

  async function moveToTrash() {
    setTrashing(true)
    const result = await window.inkbound.trashBook(folderName)
    setTrashing(false)
    setConfirmingTrash(false)

    if (result.status === 'failed') {
      showToast(`Não foi possível mover para a lixeira. ${result.message}`, { tone: 'error' })
      return
    }

    await library.reload()
    // O livro saiu da estante: o histórico recomeça, para o Alt+← não levar a ele.
    reset({ name: 'library' })
    showToast(`“${book.title}” foi para a lixeira.`, {
      action: { label: 'Desfazer', onClick: () => void undoTrash(result.trashId) }
    })
  }

  // Roda depois que esta tela já saiu (o Desfazer aparece na estante),
  // por isso só usa coisas que continuam existindo: a API, a estante e o aviso.
  async function undoTrash(trashId: string) {
    const result = await window.inkbound.restoreBook(trashId)
    if (result.status === 'failed') {
      showToast(`Não foi possível desfazer. ${result.message}`, { tone: 'error' })
      return
    }
    await library.reload()
    showToast(`“${book.title}” voltou para a estante.`)
  }

  return (
    <>
      <BookForm
        heading="Editar informações"
        backLabel="← Visão geral"
        initial={book}
        submitLabel="Salvar"
        savingLabel="Salvando…"
        failureLabel="Não foi possível salvar."
        onSubmit={save}
        onCancel={cancel}
        initialImages={coverImages}
        synopsisOf={folderName}
        extraAction={
          <button type="button" className={styles.trashButton} onClick={() => setConfirmingTrash(true)}>
            Excluir livro
          </button>
        }
      />

      <ConfirmDialog
        open={confirmingTrash}
        title={`Excluir “${book.title}”?`}
        secondaryLabel="Manter livro"
        onSecondary={() => setConfirmingTrash(false)}
        confirmLabel="Mover para a lixeira"
        busyLabel="Movendo…"
        busy={trashing}
        onConfirm={() => void moveToTrash()}
        onClose={() => setConfirmingTrash(false)}
      >
        O livro inteiro vai para a lixeira do Inkbound. Nada é apagado: logo depois aparece a opção
        Desfazer.
      </ConfirmDialog>
    </>
  )
}

function withoutSide(images: CoverImages, side: CoverSide): CoverImages {
  const next = { ...images }
  delete next[side]
  return next
}
