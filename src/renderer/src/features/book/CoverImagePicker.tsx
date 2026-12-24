import { useId, useRef, useState } from 'react'
import { COVER_SIDES, type CoverImages, type CoverSide } from '../../../../shared/book'
import { IMAGE_ACCEPT, readImageFile } from '../../lib/image-file'
import styles from './CoverImagePicker.module.css'

// A imagem de capa e a de contracapa (ajuste 24), em Editar informações. Ela sobe as duas
// quando o livro está quase pronto. Como o resto do formulário, nada muda no livro até ela
// clicar em Salvar (Cancelar desfaz a escolha).

const SIDE_NAMES: Record<CoverSide, string> = { front: 'Capa', back: 'Contracapa' }

interface CoverImagePickerProps {
  value: CoverImages
  onChange: (next: CoverImages) => void
}

export function CoverImagePicker({ value, onChange }: CoverImagePickerProps) {
  const hintId = useId()
  return (
    <fieldset className={styles.picker} aria-describedby={hintId}>
      <legend className={styles.legend}>Imagem de capa</legend>
      <p id={hintId} className={styles.hint}>
        Para quando a capa estiver pronta. A imagem já vem com o título: nada é desenhado por cima.
        Ela preenche a capa e o que sobrar é cortado. A contracapa só existe com imagem.
      </p>
      <div className={styles.slots}>
        {COVER_SIDES.map((side) => (
          <ImageSlot
            key={side}
            side={side}
            image={value[side]}
            onChange={(image) => onChange({ ...withoutSide(value, side), ...(image ? { [side]: image } : {}) })}
          />
        ))}
      </div>
    </fieldset>
  )
}

function withoutSide(images: CoverImages, side: CoverSide): CoverImages {
  const next = { ...images }
  delete next[side]
  return next
}

function ImageSlot({
  side,
  image,
  onChange
}: {
  side: CoverSide
  image: string | undefined
  onChange: (image: string | undefined) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const name = SIDE_NAMES[side]

  async function choose(file: File) {
    setProblem(null)
    setReading(true)
    try {
      onChange(await readImageFile(file))
    } catch (error) {
      setProblem((error as Error).message)
    } finally {
      setReading(false)
    }
  }

  return (
    <div className={styles.slot}>
      <span className={styles.slotName}>{name}</span>
      <div className={styles.frame}>
        {image ? (
          <img className={styles.image} src={image} alt={`Imagem da ${name.toLowerCase()}`} />
        ) : (
          <span className={styles.empty}>Sem imagem</span>
        )}
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.action}
          disabled={reading}
          onClick={() => input.current?.click()}
        >
          {reading ? 'Lendo…' : image ? 'Trocar…' : 'Escolher…'}
        </button>
        {image && (
          <button
            type="button"
            className={styles.action}
            aria-label={`Tirar a imagem da ${name.toLowerCase()}`}
            onClick={() => {
              setProblem(null)
              onChange(undefined)
            }}
          >
            Tirar
          </button>
        )}
      </div>
      {problem && (
        <span role="alert" className={styles.problem}>
          {problem}
        </span>
      )}
      <input
        ref={input}
        type="file"
        accept={IMAGE_ACCEPT}
        hidden
        aria-label={`Arquivo da imagem da ${name.toLowerCase()}`}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = '' // escolher o mesmo arquivo de novo também conta
          if (file) void choose(file)
        }}
      />
    </div>
  )
}
