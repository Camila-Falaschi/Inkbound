import { useEffect, useState } from 'react'
import type { Language } from '../../../../shared/book'
import { illustrationName, type Illustration } from '../../../../shared/illustrations'
import type { StructureNode } from '../../../../shared/manuscript'
import { firstSceneId } from '../../lib/structure'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { useStructure } from '../manuscript/StructureProvider'
import { illustrationsOnPage } from './illustrations'
import styles from './PageIllustrations.module.css'

// As ilustrações na folha do manuscrito (D8b): só para ver, fora do texto (não entram no
// que é salvo nem na contagem de palavras). Em cima, as do começo do livro (só na
// primeira cena); embaixo, as da cena e, na última cena do capítulo, as do capítulo.
// Clicar numa abre a tela Ilustrações com ela escolhida (Alt+← volta ao texto).

type Page = { top: Illustration[]; bottom: Illustration[] }

/** As ilustrações desta folha. Lidas ao abrir a cena; enquanto lê (ou se falhar), nenhuma. */
export function usePageIllustrations(path: StructureNode[]): Page {
  const { folderName } = useOpenBook()
  const structure = useStructure()
  const [illustrations, setIllustrations] = useState<Illustration[]>([])
  const sceneId = path[path.length - 1]?.id

  useEffect(() => {
    let current = true
    window.inkbound.listIllustrations(folderName).then(
      (result) => {
        if (current && result.status === 'ok') setIllustrations(result.illustrations)
      },
      () => {} // sem a lista, a folha fica só com o texto
    )
    return () => {
      current = false
    }
  }, [folderName, sceneId])

  const nodes = structure.state.status === 'ok' ? structure.state.nodes : []
  return illustrationsOnPage(illustrations, path, firstSceneId(nodes))
}

/**
 * Um bloco de ilustrações (em cima ou embaixo do texto). O bloco existe mesmo vazio: no
 * lado a lado, o alinhamento dos parágrafos observa o de cima para saber quando ele cresce.
 */
export function PageIllustrations({
  illustrations,
  language,
  where
}: {
  illustrations: Illustration[]
  language: Language
  where: 'top' | 'bottom'
}) {
  return (
    <div className={styles.block} data-illustrations={where}>
      {illustrations.map((illustration) => (
        <PageFigure key={illustration.id} illustration={illustration} language={language} />
      ))}
    </div>
  )
}

function PageFigure({ illustration, language }: { illustration: Illustration; language: Language }) {
  const { folderName } = useOpenBook()
  const { navigate } = useNavigation()
  const src = useFullImage(folderName, illustration)
  const name = illustrationName(illustration)
  // A legenda só aparece no jeito "Com legenda", no idioma desta folha.
  const caption = illustration.display === 'caption' ? (illustration.captions[language] ?? '').trim() : ''

  return (
    <figure className={styles.figure} data-display={illustration.display}>
      <button
        type="button"
        className={styles.open}
        title={`${name} · abrir em Ilustrações`}
        onClick={() => navigate({ name: 'book', folderName, view: 'illustrations', illustrationId: illustration.id })}
      >
        {/* width e height dão a proporção: o espaço fica reservado antes de a imagem chegar. */}
        <img className={styles.image} src={src} width={illustration.width} height={illustration.height} alt={name} />
      </button>
      {caption && <figcaption className={styles.caption}>{caption}</figcaption>}
    </figure>
  )
}

// As imagens inteiras já lidas, por livro e ilustração. A imagem de uma ilustração nunca
// muda (para trocar, ela adiciona outra), então pode ficar guardada enquanto o app está aberto.
const fullImages = new Map<string, Promise<string | null>>()

/** A imagem inteira; enquanto ela chega (ou se não der para ler), a miniatura. */
function useFullImage(folderName: string, illustration: Illustration): string {
  const key = `${folderName}\n${illustration.id}`
  const [full, setFull] = useState<{ key: string; dataUrl: string } | null>(null)

  useEffect(() => {
    let current = true
    let loading = fullImages.get(key)
    if (!loading) {
      loading = window.inkbound.getIllustrationImage(folderName, illustration.id).then(
        (result) => (result.status === 'ok' ? result.dataUrl : null),
        () => null
      )
      fullImages.set(key, loading)
      // Se falhou, a próxima vez tenta de novo.
      loading.then((dataUrl) => {
        if (dataUrl === null) fullImages.delete(key)
      })
    }
    loading.then((dataUrl) => {
      if (current && dataUrl) setFull({ key, dataUrl })
    })
    return () => {
      current = false
    }
  }, [folderName, illustration.id, key])

  return full?.key === key ? full.dataUrl : illustration.thumb
}
