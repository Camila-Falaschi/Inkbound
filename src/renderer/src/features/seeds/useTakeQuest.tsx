import { useState } from 'react'
import { promotedBookTitle } from '../../../../shared/labels'
import type { PromoteSeedResult, Seed } from '../../../../shared/library-data'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useLibrary } from '../library/LibraryProvider'
import { useLibraryData } from '../library/LibraryDataProvider'

// "Pegue essa quest" (decidido com ela em 2026-12-18, AJ20): a quest vira livro na hora.
// Tudo o que ela escreve vira livro, mesmo do tamanho de um conto ou de um poema; antes,
// pegar a quest abria um conto à parte, e virar livro era outro passo ("Promover a livro").
//
// Pergunta antes (criar o livro não tem Desfazer e a quest sai do quadro) e, confirmado,
// cria o livro: o Brainstorm dele recebe a ideia, a inspiração, os fragmentos e o conto,
// se uma quest antiga já tinha um (ver promoteSeedToBook no processo principal). Depois
// abre o Brainstorm do livro novo, com o cursor no fim, pronto para escrever.

export function useTakeQuest(seed: Seed | null) {
  const { replace } = useNavigation()
  const showToast = useToast()
  const libraryData = useLibraryData()
  const library = useLibrary()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  async function take(target: Seed) {
    setBusy(true)
    const result: PromoteSeedResult = await window.inkbound
      .promoteSeed(target.id)
      .catch((error: unknown) => ({ status: 'failed', message: String(error) }))
    setBusy(false)
    setAsking(false)
    if (result.status === 'failed') {
      showToast(`Não foi possível criar o livro. ${result.message}`, { tone: 'error' })
      return
    }
    void libraryData.reload() // a contagem do Stories Board no trilho
    await library.reload() // o livro novo na estante
    // replace: a quest sai do histórico (ela não está mais no quadro), e o "voltar" leva ao quadro.
    replace({ name: 'book', folderName: result.folderName, view: 'brainstorm', writeAtEnd: true })
    showToast(`“${result.title}” virou livro. A quest está no Brainstorm dele.`)
  }

  // Uma quest antiga pode ter um conto começado (de antes desta mudança): ele vai junto.
  const withStory = seed?.story && seed.story.wordCount > 0
  const dialog = asking && seed && (
    <ConfirmDialog
      open
      title={`Começar o livro “${promotedBookTitle(seed, null)}”?`}
      secondaryLabel="Agora não"
      onSecondary={() => setAsking(false)}
      confirmLabel="Criar o livro"
      busyLabel="Criando…"
      busy={busy}
      confirmVariant="primary"
      onConfirm={() => void take(seed)}
      onClose={() => !busy && setAsking(false)}
    >
      A ideia, a inspiração e os fragmentos vão para o Brainstorm do livro novo
      {withStory ? ', junto com o conto que você começou,' : ''} e a quest sai do quadro. Nome e capa ficam para
      depois, em Editar informações.
    </ConfirmDialog>
  )

  return { ask: () => setAsking(true), asking, busy, dialog }
}
