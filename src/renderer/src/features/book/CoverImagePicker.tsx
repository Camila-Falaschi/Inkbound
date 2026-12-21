import { useId, useRef, useState } from 'react'
import { COVER_SIDES, type CoverImages, type CoverSide } from '../../../../shared/book'
import styles from './CoverImagePicker.module.css'

// A imagem de capa e a de contracapa (ajuste 24), em Editar informações. Ela sobe as duas
// quando o livro está quase pronto. Como o resto do formulário, nada muda no livro até ela
// clicar em Salvar (Cancelar desfaz a escolha).

const SIDE_NAMES: Record<CoverSide, string> = { front: 'Capa', back: 'Contracapa' }

/** Arquivos que o Inkbound consegue guardar direto; os outros viram PNG aqui. */
const DIRECT_TYPES = ['image/png', 'image/jpeg']
/** Maior arquivo aceito (o processo principal recebe a imagem inteira antes de reduzir). */
const MAX_FILE_BYTES = 40 * 1024 * 1024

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
    if (file.size > MAX_FILE_BYTES) {
      setProblem('Imagem grande demais (o limite é 40 MB).')
      return
    }
    setReading(true)
    try {
      onChange(await readImageFile(file))
    } catch {
      setProblem('Não foi possível ler essa imagem.')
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
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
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

/**
 * O arquivo escolhido como data URL. Antes, a imagem é aberta aqui: um arquivo estragado
 * já avisa na hora. PNG e JPEG vão como estão (o processo principal reduz); os outros
 * (WebP, GIF, BMP) viram PNG aqui, porque o processo principal só sabe ler PNG e JPEG.
 */
async function readImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
  const picture = new Image()
  picture.src = dataUrl
  await picture.decode()
  if (DIRECT_TYPES.includes(file.type)) return dataUrl

  const canvas = document.createElement('canvas')
  canvas.width = picture.naturalWidth
  canvas.height = picture.naturalHeight
  const context = canvas.getContext('2d')
  if (!context || canvas.width === 0 || canvas.height === 0) throw new Error('imagem vazia')
  context.drawImage(picture, 0, 0)
  return canvas.toDataURL('image/png')
}
