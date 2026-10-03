import { useState } from 'react'
import type { BookInfo } from '../../../../shared/book'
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

  if (state.status === 'loading') return null
  if (state.status === 'failed') return <BookUnavailable message={state.message} />

  const book = state.overview.book

  // Sair desta tela volta para a Visão geral.
  function leave() {
    if (canGoBack) back()
    else navigate({ name: 'book', folderName, view: 'overview' })
  }

  async function save(info: BookInfo): Promise<FormOutcome> {
    const result = await window.inkbound.updateBook(folderName, info)
    if (result.status !== 'saved') return result

    // O livro aberto e a estante mostram as informações novas.
    await Promise.all([reload(), library.reload()])
    showToast('Informações salvas.')
    leave()
    return { status: 'done' }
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
        onCancel={leave}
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
