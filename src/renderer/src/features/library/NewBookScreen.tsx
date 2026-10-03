import { useState } from 'react'
import { COVER_COLORS, type CoverColor, type Language } from '../../../../shared/book'
import { BookCover, COVER_PALETTES } from '../../components/BookCover'
import { Button } from '../../components/Button'
import { LockIcon } from '../../components/icons'
import { useNavigation } from '../../navigation/NavigationProvider'
import styles from './NewBookScreen.module.css'

const GENRES = [
  'Fantasia',
  'Ficção literária',
  'Mistério',
  'Romance',
  'Ficção científica',
  'Não ficção',
  'Outro'
]

const LANGUAGE_OPTIONS: { code: Language; name: string; tag: string }[] = [
  { code: 'pt-BR', name: 'Português', tag: 'PT-BR' },
  { code: 'en-US', name: 'English', tag: 'EN-US' }
]

// Tela "Novo livro" (design: NewBook.dc.html).
// Por enquanto é só o formulário: "Criar livro" ainda não salva nada.
// A criação de verdade (pasta + arquivo do livro) entra no passo 6.
// Diferenças em relação ao design, combinadas antes:
// - sem "Choose folder": todo livro vai para a biblioteca única;
// - sem imagem de capa por enquanto: só a capa tipográfica.
export function NewBookScreen() {
  const { navigate, back, canGoBack } = useNavigation()

  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [genre, setGenre] = useState(GENRES[0])
  const [languages, setLanguages] = useState<Language[]>(['pt-BR', 'en-US'])
  const [coverColor, setCoverColor] = useState<CoverColor>('clay')

  function toggleLanguage(code: Language) {
    setLanguages((current) =>
      current.includes(code) ? current.filter((l) => l !== code) : [...current, code]
    )
  }

  // Sair desta tela volta para onde a pessoa estava (normalmente "Meus livros").
  function leave() {
    if (canGoBack) back()
    else navigate({ name: 'library' })
  }

  return (
    <div className={styles.screen}>
      <form
        aria-label="Novo livro"
        className={styles.form}
        onSubmit={(event) => event.preventDefault() /* salvar entra no passo 6 */}
      >
        <button type="button" className={styles.backLink} onClick={leave}>
          ← Meus livros
        </button>
        <h1 className={styles.title}>Novo livro</h1>

        <div className={styles.field}>
          <label htmlFor="nb-title" className={styles.label}>
            Título
          </label>
          <input
            id="nb-title"
            className={`${styles.input} ${styles.titleInput}`}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            autoFocus
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="nb-author" className={styles.label}>
            Autor
          </label>
          <input
            id="nb-author"
            className={styles.input}
            placeholder="Seu nome ou pseudônimo"
            value={author}
            onChange={(event) => setAuthor(event.target.value)}
          />
        </div>

        <div className={styles.row}>
          <fieldset className={styles.languages}>
            <legend className={styles.label}>Idiomas</legend>
            {LANGUAGE_OPTIONS.map((option) => (
              <label key={option.code} className={styles.languageOption}>
                <input
                  type="checkbox"
                  checked={languages.includes(option.code)}
                  onChange={() => toggleLanguage(option.code)}
                />
                <span className={styles.languageName}>{option.name}</span>
                <span className={styles.languageTag}>{option.tag}</span>
              </label>
            ))}
          </fieldset>

          <div className={styles.field}>
            <label htmlFor="nb-genre" className={styles.label}>
              Gênero
            </label>
            <select
              id="nb-genre"
              className={styles.select}
              value={genre}
              onChange={(event) => setGenre(event.target.value)}
            >
              {GENRES.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>

        <p className={styles.localNote}>
          <LockIcon />
          Seu livro fica guardado neste computador.
        </p>

        <div className={styles.actions}>
          <Button variant="secondary" onClick={leave}>
            Cancelar
          </Button>
          <Button type="submit">Criar livro</Button>
        </div>
      </form>

      <aside className={styles.preview} aria-label="Prévia da capa">
        <span className={styles.previewLabel}>PRÉVIA</span>
        <BookCover title={title} color={coverColor} />
        <p className={styles.previewNote}>
          Sem imagem, uma capa tipográfica é criada a partir do título. Você pode mudá-la quando
          quiser.
        </p>
        <div role="radiogroup" aria-label="Cor da capa" className={styles.swatches}>
          {COVER_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              role="radio"
              aria-checked={color === coverColor}
              aria-label={COVER_PALETTES[color].label}
              title={COVER_PALETTES[color].label}
              className={styles.swatch}
              style={{ '--swatch': COVER_PALETTES[color].background } as React.CSSProperties}
              onClick={() => setCoverColor(color)}
            />
          ))}
        </div>
      </aside>
    </div>
  )
}
