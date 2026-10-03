import { useRef, useState } from 'react'
import {
  COVER_COLORS,
  type BookInfo,
  type BookInfoErrors,
  type CoverColor,
  type Language
} from '../../../../shared/book'
import { BookCover, COVER_PALETTES } from '../../components/BookCover'
import { Button } from '../../components/Button'
import { LockIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useLibrary } from './LibraryProvider'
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
// Diferenças em relação ao design, combinadas antes:
// - sem "Choose folder": todo livro vai para a biblioteca única;
// - sem imagem de capa por enquanto: só a capa tipográfica.
export function NewBookScreen() {
  const { navigate, back, canGoBack } = useNavigation()
  const showToast = useToast()
  const { reload } = useLibrary()
  const titleRef = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [genre, setGenre] = useState(GENRES[0] ?? '')
  const [languages, setLanguages] = useState<Language[]>(['pt-BR', 'en-US'])
  const [coverColor, setCoverColor] = useState<CoverColor>('clay')

  const [errors, setErrors] = useState<BookInfoErrors>({}) // erros por campo
  const [failure, setFailure] = useState<string | null>(null) // falha ao gravar
  const [saving, setSaving] = useState(false)

  // Ao mexer num campo com erro, a mensagem daquele campo some.
  function clearError(field: keyof BookInfo) {
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function toggleLanguage(code: Language) {
    clearError('languages')
    setLanguages((current) =>
      current.includes(code) ? current.filter((l) => l !== code) : [...current, code]
    )
  }

  // Sair desta tela volta para onde a pessoa estava (normalmente "Meus livros").
  function leave() {
    if (canGoBack) back()
    else navigate({ name: 'library' })
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (saving) return // evita criar o livro duas vezes com clique duplo

    setSaving(true)
    setFailure(null)
    try {
      // A validação de verdade acontece no processo principal (library-service.ts).
      const result = await window.inkbound.createBook({ title, author, genre, languages, coverColor })

      switch (result.status) {
        case 'created':
          // Atualiza a estante antes de voltar, para o livro novo já estar lá.
          await reload()
          showToast(`“${result.book.title}” foi criado.`)
          leave()
          break
        case 'invalid':
          setErrors(result.errors)
          if (result.errors.title) titleRef.current?.focus()
          break
        case 'failed':
          setFailure(result.message)
          break
      }
    } catch (error) {
      // Falha na própria comunicação com o processo principal (não deveria acontecer).
      setFailure(String(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={styles.screen}>
      <form aria-label="Novo livro" className={styles.form} onSubmit={handleSubmit} noValidate>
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
            ref={titleRef}
            className={`${styles.input} ${styles.titleInput}`}
            value={title}
            onChange={(event) => {
              clearError('title')
              setTitle(event.target.value)
            }}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? 'nb-title-error' : undefined}
            autoFocus
          />
          {errors.title && (
            <span id="nb-title-error" className={styles.error}>
              {errors.title}
            </span>
          )}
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
          <fieldset
            className={styles.languages}
            aria-invalid={errors.languages ? true : undefined}
            aria-describedby={errors.languages ? 'nb-languages-error' : undefined}
          >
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
            {errors.languages && (
              <span id="nb-languages-error" className={styles.error}>
                {errors.languages}
              </span>
            )}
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

        {failure && (
          <p role="alert" className={styles.failure}>
            Não foi possível criar o livro. {failure}
          </p>
        )}

        <div className={styles.actions}>
          <Button variant="secondary" onClick={leave} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Criando…' : 'Criar livro'}
          </Button>
        </div>
      </form>

      <aside className={styles.preview} aria-label="Prévia da capa">
        <span className={styles.previewLabel}>PRÉVIA</span>
        <div className={styles.previewCover}>
          <BookCover title={title} color={coverColor} />
        </div>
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
