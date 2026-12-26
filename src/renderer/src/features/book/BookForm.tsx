import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  COVER_COLORS,
  DEFAULT_COVER_DESIGN,
  type BookInfo,
  type BookInfoErrors,
  type CoverColor,
  type CoverDesign,
  type CoverImages,
  type Language,
  type Synopsis
} from '../../../../shared/book'
import { BookCover, COVER_PALETTES } from '../../components/BookCover'
import { Button } from '../../components/Button'
import { LockIcon } from '../../components/icons'
import { LANGUAGE_NAMES } from '../../lib/format'
import styles from './BookForm.module.css'
import { CoverImagePicker } from './CoverImagePicker'
import { CoverPicker } from './CoverPicker'
import { SynopsisFields } from './SynopsisFields'

// Formulário das informações de um livro (design: NewBook.dc.html).
// Usado para criar (NewBookScreen) e para editar (EditBookScreen): o formulário
// cuida dos campos, erros e do estado "salvando"; quem o usa decide o que fazer
// com os dados (criar ou salvar) e para onde ir depois.
//
// São duas abas (ajuste 37): Sobre o livro e Capa. As duas ficam sempre na tela, uma delas
// escondida, então trocar de aba não perde nada, e o Salvar vale para as duas.

const TABS = [
  { id: 'about', label: 'Sobre o livro' },
  { id: 'cover', label: 'Capa' }
] as const
type Tab = (typeof TABS)[number]['id']

export const GENRES = [
  'Fantasia',
  'Ficção literária',
  'Mistério',
  'Romance',
  'Ficção científica',
  'Não ficção',
  'Outro'
]

const LANGUAGE_OPTIONS: { code: Language; tag: string }[] = [
  { code: 'pt-BR', tag: 'PT-BR' },
  { code: 'en-US', tag: 'EN-US' },
  { code: 'it-IT', tag: 'IT-IT' }
]

/** O que o envio do formulário deu: pronto, dados com problema ou falha ao gravar. */
export type FormOutcome =
  | { status: 'done' }
  | { status: 'invalid'; errors: BookInfoErrors }
  | { status: 'failed'; message: string }

interface BookFormProps {
  heading: string
  backLabel: string // ex.: "← Meus livros"
  initial: BookInfo
  submitLabel: string // ex.: "Criar livro"
  savingLabel: string // ex.: "Criando…"
  failureLabel: string // ex.: "Não foi possível criar o livro."
  /** "images": a imagem de capa e a de contracapa escolhidas (só quando há "initialImages"). */
  onSubmit: (info: BookInfo, images: CoverImages) => Promise<FormOutcome>
  onCancel: () => void
  /**
   * As imagens que o livro já tem. Com elas, o formulário mostra a escolha da imagem de capa
   * (só em Editar informações: no Novo livro o livro ainda não existe).
   */
  initialImages?: CoverImages
  /**
   * A pasta do livro: com ela, o formulário mostra a sinopse (ajuste 26; só em Editar
   * informações, como ela escolheu).
   */
  synopsisOf?: string
  /** Ação extra à esquerda dos botões (ex.: "Excluir livro" na edição). */
  extraAction?: React.ReactNode
}

export function BookForm(props: BookFormProps) {
  const { heading, backLabel, initial, submitLabel, savingLabel, failureLabel, onSubmit, onCancel } = props
  const titleRef = useRef<HTMLInputElement>(null)

  const [tab, setTab] = useState<Tab>('about')
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({})

  const [title, setTitle] = useState(initial.title)
  const [genre, setGenre] = useState(initial.genre)
  const [languages, setLanguages] = useState<Language[]>(initial.languages)
  const [coverColor, setCoverColor] = useState<CoverColor>(initial.coverColor)
  const [cover, setCover] = useState<CoverDesign>(initial.cover ?? DEFAULT_COVER_DESIGN)
  const [synopsis, setSynopsis] = useState<Synopsis>(initial.synopsis ?? {})
  const [images, setImages] = useState<CoverImages>(props.initialImages ?? {})

  const [errors, setErrors] = useState<BookInfoErrors>({}) // erros por campo
  const [failure, setFailure] = useState<string | null>(null) // falha ao gravar
  const [saving, setSaving] = useState(false)

  // Um livro antigo pode ter um gênero que não está na lista: ele continua aparecendo.
  const genreOptions = GENRES.includes(genre) ? GENRES : [genre, ...GENRES]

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

  // As setas trocam de aba, como é o costume.
  function handleTabKey(event: React.KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const next: Tab = tab === 'about' ? 'cover' : 'about'
    setTab(next)
    tabRefs.current[next]?.focus()
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (saving) return // evita enviar duas vezes com clique duplo

    setSaving(true)
    setFailure(null)
    try {
      // A validação de verdade acontece no processo principal (library-service.ts).
      const outcome = await onSubmit(
        { title, genre, languages, coverColor, cover, ...(props.synopsisOf ? { synopsis } : {}) },
        images
      )
      if (outcome.status === 'invalid') {
        setErrors(outcome.errors)
        // O problema pode estar na outra aba: ela abre antes, para a mensagem aparecer.
        const about = outcome.errors.title || outcome.errors.languages || outcome.errors.genre
        flushSync(() => setTab(about ? 'about' : 'cover'))
        if (outcome.errors.title) titleRef.current?.focus()
      } else if (outcome.status === 'failed') {
        setFailure(outcome.message)
      }
    } catch (error) {
      // Falha na própria comunicação com o processo principal (não deveria acontecer).
      setFailure(String(error))
    } finally {
      setSaving(false)
    }
  }

  const preview = <BookCover title={title} color={coverColor} cover={cover} image={images.front} />

  return (
    <div className={styles.screen}>
      <form aria-label={heading} className={styles.form} onSubmit={handleSubmit} noValidate>
        <button type="button" className={styles.backLink} onClick={onCancel}>
          {backLabel}
        </button>
        <h1 className={styles.title}>{heading}</h1>

        <div role="tablist" aria-label={heading} className={styles.tabs} onKeyDown={handleTabKey}>
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              ref={(element) => {
                tabRefs.current[id] = element
              }}
              type="button"
              role="tab"
              id={`bf-tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`bf-panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              className={styles.tab}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          role="tabpanel"
          id="bf-panel-about"
          aria-labelledby="bf-tab-about"
          hidden={tab !== 'about'}
          className={styles.panel}
        >
          <div className={styles.fields}>
            <div className={styles.field}>
              <label htmlFor="bf-title" className={styles.label}>
                Título
              </label>
              <input
                id="bf-title"
                ref={titleRef}
                className={`${styles.input} ${styles.titleInput}`}
                value={title}
                onChange={(event) => {
                  clearError('title')
                  setTitle(event.target.value)
                }}
                aria-invalid={errors.title ? true : undefined}
                aria-describedby={errors.title ? 'bf-title-error' : undefined}
                autoFocus
              />
              {errors.title && (
                <span id="bf-title-error" className={styles.error}>
                  {errors.title}
                </span>
              )}
            </div>

            <div className={styles.row}>
              <fieldset
                className={styles.languages}
                aria-invalid={errors.languages ? true : undefined}
                aria-describedby={errors.languages ? 'bf-languages-error' : undefined}
              >
                <legend className={styles.label}>Idiomas</legend>
                {LANGUAGE_OPTIONS.map((option) => (
                  <label key={option.code} className={styles.languageOption}>
                    <input
                      type="checkbox"
                      checked={languages.includes(option.code)}
                      onChange={() => toggleLanguage(option.code)}
                    />
                    <span className={styles.languageName}>{LANGUAGE_NAMES[option.code]}</span>
                    <span className={styles.languageTag}>{option.tag}</span>
                  </label>
                ))}
                {errors.languages && (
                  <span id="bf-languages-error" className={styles.error}>
                    {errors.languages}
                  </span>
                )}
              </fieldset>

              <div className={styles.field}>
                <label htmlFor="bf-genre" className={styles.label}>
                  Gênero
                </label>
                <select
                  id="bf-genre"
                  className={styles.select}
                  value={genre}
                  onChange={(event) => setGenre(event.target.value)}
                >
                  {genreOptions.map((g) => (
                    <option key={g} value={g}>
                      {g === '' ? 'Sem gênero' : g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {props.synopsisOf && (
              <SynopsisFields
                folderName={props.synopsisOf}
                languages={languages}
                value={synopsis}
                onChange={setSynopsis}
              />
            )}
          </div>
          <div className={styles.aside}>
            <div className={styles.smallPreview}>{preview}</div>
            <button type="button" className={styles.coverLink} onClick={() => setTab('cover')}>
              Mudar a capa →
            </button>
          </div>
        </div>

        <div
          role="tabpanel"
          id="bf-panel-cover"
          aria-labelledby="bf-tab-cover"
          hidden={tab !== 'cover'}
          className={`${styles.panel} ${styles.coverPanel}`}
        >
          <div className={styles.preview}>
            <div className={styles.previewCover}>{preview}</div>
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
            <p className={styles.previewNote}>
              {images.front
                ? 'Com a imagem, a capa é só ela. A cor e os enfeites ficam guardados para quando você tirar a imagem.'
                : 'A capa é feita com o título, a cor e os enfeites que você escolher. Dá para mudar quando quiser.'}
            </p>
          </div>
          <div className={styles.fields}>
            <CoverPicker
              color={coverColor}
              value={cover}
              onChange={(next) => {
                clearError('cover')
                setCover(next)
              }}
            />
            {errors.cover && <span className={styles.error}>{errors.cover}</span>}

            {props.initialImages && <CoverImagePicker value={images} onChange={setImages} />}
          </div>
        </div>

        <p className={styles.localNote}>
          <LockIcon />
          Seu livro fica guardado neste computador.
        </p>

        {failure && (
          <p role="alert" className={styles.failure}>
            {failureLabel} {failure}
          </p>
        )}

        <div className={styles.actions}>
          {props.extraAction && <div className={styles.extraAction}>{props.extraAction}</div>}
          <Button variant="secondary" onClick={onCancel} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? savingLabel : submitLabel}
          </Button>
        </div>
      </form>
    </div>
  )
}
