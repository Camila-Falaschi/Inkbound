import { DEFAULT_COVER_COLOR, DEFAULT_COVER_DESIGN, type BookInfo } from '../../../../shared/book'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { BookForm, GENRES, type FormOutcome } from '../book/BookForm'
import { useLibrary } from './LibraryProvider'

// Tela "Novo livro" (design: NewBook.dc.html).
// Diferenças em relação ao design, combinadas antes:
// - sem "Choose folder": todo livro vai para a biblioteca única;
// - sem imagem de capa por enquanto: só a capa tipográfica, com os enfeites (ajuste 22).

const NEW_BOOK: BookInfo = {
  title: '',
  genre: GENRES[0] ?? '',
  languages: ['pt-BR', 'en-US'],
  coverColor: DEFAULT_COVER_COLOR,
  cover: DEFAULT_COVER_DESIGN
}

export function NewBookScreen() {
  const { navigate, back, canGoBack } = useNavigation()
  const showToast = useToast()
  const { reload } = useLibrary()

  // Sair desta tela volta para onde a pessoa estava (normalmente "Meus livros").
  function leave() {
    if (canGoBack) back()
    else navigate({ name: 'library' })
  }

  async function create(info: BookInfo): Promise<FormOutcome> {
    const result = await window.inkbound.createBook(info)
    if (result.status !== 'created') return result

    // Atualiza a estante antes de voltar, para o livro novo já estar lá.
    await reload()
    showToast(`“${result.book.title}” foi criado.`)
    leave()
    return { status: 'done' }
  }

  return (
    <BookForm
      heading="Novo livro"
      backLabel="← Meus livros"
      initial={NEW_BOOK}
      submitLabel="Criar livro"
      savingLabel="Criando…"
      failureLabel="Não foi possível criar o livro."
      onSubmit={create}
      onCancel={leave}
    />
  )
}
