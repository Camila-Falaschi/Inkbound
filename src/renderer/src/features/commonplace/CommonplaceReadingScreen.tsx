import { SeparatedText } from '../../components/SeparatedText'
import { useEffect, useState } from 'react'
import type { Fragment } from '../../../../shared/library-data'
import { ChevronIcon, ChevronLeftIcon, ShuffleIcon } from '../../components/icons'
import { formatDayMonth } from '../../lib/format'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useLibraryData } from '../library/LibraryDataProvider'
import { EmptyNote, LibraryDataScreen } from '../library/LibraryDataScreen'
import { filtersLabel, matchesFilters, wallRoute, type CommonplaceFilters } from './filters'
import { KIND_LABELS } from './kinds'
import { useFragments } from './useFragments'
import styles from './CommonplaceReadingScreen.module.css'

// Leitura do Commonplace (design: CommonplaceReading.dc.html): um fragmento por vez,
// num papel grande, com anterior, "Outro" (sorteado) e próximo.
// Mostra os mesmos fragmentos do mural: os mesmos filtros, na mesma ordem (mais novos
// primeiro). A lista é circular: depois do último vem o primeiro, e vice-versa.
// Teclado: ← e → passam de fragmento; Esc volta ao mural.

interface CommonplaceReadingScreenProps {
  filters: CommonplaceFilters
  /** Fragmento por onde começar (null = o primeiro). */
  startId: string | null
}

export function CommonplaceReadingScreen({ filters, startId }: CommonplaceReadingScreenProps) {
  const { state } = useLibraryData()
  // Banco danificado ou ilegível: a moldura de sempre mostra o problema (e o restaurar).
  if (state.status === 'damaged' || state.status === 'failed') {
    return (
      <LibraryDataScreen title="Commonplace" tagline="Fragmentos que ainda não pertencem a lugar nenhum.">
        {null}
      </LibraryDataScreen>
    )
  }
  return <Reading filters={filters} startId={startId} />
}

function Reading({ filters, startId }: CommonplaceReadingScreenProps) {
  const { replace } = useNavigation()
  const { list } = useFragments()
  const [currentId, setCurrentId] = useState<string | null>(startId)

  const visible = list.status === 'ok' ? list.fragments.filter((fragment) => matchesFilters(fragment, filters)) : []
  const total = visible.length
  // O fragmento atual; se ele não está na lista (ou ainda não foi escolhido), o primeiro.
  const found = visible.findIndex((fragment) => fragment.id === currentId)
  const index = found >= 0 ? found : 0
  const fragment = visible[index] ?? null

  // Volta ao mural com os mesmos filtros. Se o mural é a tela de baixo no histórico,
  // só volta para ela (ver "replace" em history.ts).
  function backToWall() {
    replace(wallRoute(filters))
  }

  // Anda "step" posições, dando a volta nas pontas (circular).
  function go(step: number) {
    if (total === 0) return
    setCurrentId(visible[(index + step + total) % total]!.id)
  }

  // "Outro": um fragmento sorteado, sempre diferente do atual.
  function another() {
    if (total < 2) return
    const offset = 1 + Math.floor(Math.random() * (total - 1))
    go(offset)
  }

  // Teclado. Sem lista de dependências: registra de novo a cada render, para as
  // funções sempre verem a lista e a posição atuais (é barato).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // Alt+← é o "voltar" do app inteiro (NavigationProvider): aqui não mexe.
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'ArrowLeft') go(-1)
      else if (event.key === 'ArrowRight') go(1)
      else if (event.key === 'Escape') backToWall()
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <div className={styles.reading}>
      <div className={styles.top}>
        <button type="button" className={styles.back} onClick={backToWall}>
          ← Voltar ao mural
        </button>
        {fragment && (
          <span className={styles.position} aria-live="polite">
            {index + 1} de {total} · {filtersLabel(filters)}
          </span>
        )}
      </div>

      <div className={styles.stage}>
        {list.status === 'failed' && (
          <p className={styles.failure} role="alert">
            Não foi possível ler o Commonplace. {list.message}
          </p>
        )}
        {list.status === 'ok' && !fragment && (
          <EmptyNote>
            {list.fragments.length === 0
              ? 'Ainda não há fragmentos para ler.'
              : `Nenhum fragmento com esses filtros (${filtersLabel(filters)}).`}
          </EmptyNote>
        )}
        {fragment && <ReadingPaper fragment={fragment} />}
      </div>

      {fragment && (
        <div className={styles.controls}>
          <button type="button" className={styles.round} aria-label="Fragmento anterior" onClick={() => go(-1)}>
            <ChevronLeftIcon />
          </button>
          <button type="button" className={styles.another} onClick={another} disabled={total < 2}>
            <ShuffleIcon />
            Outro
          </button>
          <button type="button" className={styles.round} aria-label="Próximo fragmento" onClick={() => go(1)}>
            <ChevronIcon size={16} />
          </button>
        </div>
      )}
    </div>
  )
}

// O papel com o fragmento: tipo em maiúsculas, o texto grande e, embaixo,
// fonte (citação) e data. A palavra vem com o significado embaixo.
function ReadingPaper({ fragment }: { fragment: Fragment }) {
  const source = fragment.kind === 'quote' ? fragment.source : ''
  const meta = [source, formatDayMonth(fragment.createdAt)]
    .filter((part) => part !== '')
    .join(' · ')

  return (
    <figure className={styles.paper}>
      <span className={styles.kind}>{KIND_LABELS[fragment.kind].toUpperCase()}</span>
      <blockquote className={styles.text} data-size={textSize(fragment.text)}>
        {fragment.kind === 'word' ? (
          <>
            <span className={styles.word}><SeparatedText text={fragment.text} /></span>
            {fragment.meaning && <span className={styles.meaning}>{fragment.meaning}</span>}
          </>
        ) : (
          <SeparatedText text={fragment.text} />
        )}
      </blockquote>
      <figcaption className={styles.meta}>{meta}</figcaption>
    </figure>
  )
}

// Tamanho da letra pelo comprimento do texto: os 36 px do design são para frases
// curtas; uma citação longa ficaria enorme.
function textSize(text: string): 'large' | 'medium' | 'small' {
  if (text.length <= 140) return 'large'
  if (text.length <= 320) return 'medium'
  return 'small'
}
