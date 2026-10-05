import { useEffect, useState } from 'react'
import type { Language } from '../../../../shared/book'
import type { StructureNode } from '../../../../shared/manuscript'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { Button } from '../../components/Button'
import { findPath } from '../../lib/structure'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { SceneEditor } from './SceneEditor'
import { useStructure } from './StructureProvider'
import styles from './ManuscriptScreen.module.css'

// Manuscrito (design: Main.dc.html): decide o que mostrar (avisos ou a folha
// com o editor) e carrega o texto da cena aberta.
// O texto mora sempre numa cena; quando o capítulo tem uma cena só, ela fica
// escondida e a tela mostra só o capítulo.
export function ManuscriptScreen({ sceneId }: { sceneId: string | null }) {
  const { state: bookState } = useOpenBook()
  const structure = useStructure()
  const { state } = structure

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />
  if (state.status === 'loading') return null // é rápido; evita piscar uma tela vazia
  if (state.status === 'failed') {
    return (
      <Notice title="Não foi possível ler a estrutura do livro">
        <p>{state.message}</p>
      </Notice>
    )
  }

  if (state.nodes.length === 0) {
    return (
      <Notice title="Este livro ainda não tem capítulos">
        <p>O texto do livro fica nos capítulos. Se quiser, depois dá para dividir um capítulo em cenas.</p>
        <Button onClick={() => void structure.addChapter(null)}>Criar o primeiro capítulo</Button>
      </Notice>
    )
  }

  const path = sceneId ? findPath(state.nodes, sceneId) : null
  if (!path) {
    return (
      <Notice title={sceneId ? 'Este texto não está mais na estrutura' : 'Nenhum capítulo aberto'}>
        <p>Escolha um capítulo na ESTRUTURA, à esquerda.</p>
      </Notice>
    )
  }

  // key: cada cena, em cada idioma, ganha uma página nova (texto carregado do zero,
  // desfazer próprio). Ao trocar, a página que sai salva o que estiver pendente.
  const language = structure.language
  if (!language) return null
  return <ScenePage key={`${path[path.length - 1]!.id}:${language}`} path={path} language={language} />
}

type TextState =
  | { status: 'loading' }
  | { status: 'ok'; doc: RichTextDoc | null }
  | { status: 'failed'; message: string }

// Carrega o texto da cena e só então mostra o editor. Se o texto não puder
// ser lido, mostra o erro em vez de uma página em branco (que, salva, apagaria o texto).
function ScenePage({ path, language }: { path: StructureNode[]; language: Language }) {
  const { folderName } = useOpenBook()
  const sceneId = path[path.length - 1]!.id
  const [text, setText] = useState<TextState>({ status: 'loading' })

  useEffect(() => {
    let current = true // ignora a resposta se a pessoa já saiu desta cena
    window.inkbound.getSceneText(folderName, language, sceneId).then(
      (result) => {
        if (!current) return
        setText(
          result.status === 'ok'
            ? { status: 'ok', doc: result.doc }
            : { status: 'failed', message: result.message }
        )
      },
      (error: unknown) => current && setText({ status: 'failed', message: String(error) })
    )
    return () => {
      current = false
    }
  }, [folderName, language, sceneId])

  if (text.status === 'loading') return null // é rápido; evita piscar uma folha vazia
  if (text.status === 'failed') {
    return (
      <Notice title="Não foi possível abrir este texto">
        <p>{text.message}</p>
      </Notice>
    )
  }
  return <SceneEditor path={path} language={language} initialDoc={text.doc} />
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={styles.noticeScreen}>
      <section className={styles.notice}>
        <h1 className={styles.noticeTitle}>{title}</h1>
        {children}
      </section>
    </div>
  )
}
