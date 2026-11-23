import type { Language } from '../../../../shared/book'
import type { StructureNode } from '../../../../shared/manuscript'
import { Button } from '../../components/Button'
import { findPath } from '../../lib/structure'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { BrainstormPanel } from '../brainstorm/BrainstormPanel'
import { CharactersPanel } from '../characters/CharactersPanel'
import { CommonplaceDrawer } from '../commonplace/CommonplaceDrawer'
import { SceneEditor } from './SceneEditor'
import { SplitView } from './SplitView'
import { useStructure } from './StructureProvider'
import { useStoredText } from './useSceneText'
import styles from './ManuscriptScreen.module.css'

// Manuscrito (design: Main.dc.html): decide o que mostrar — avisos, a folha de
// um idioma, os dois idiomas lado a lado (Bilingual.dc.html) ou a folha com o
// Brainstorm ao lado (EarlierVersion.dc.html). É um ou outro (ver StructureProvider).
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

  // key: cada cena (e, na página única, cada idioma) ganha uma página nova: texto
  // carregado do zero e desfazer próprio. Ao trocar, a página que sai salva o que estiver pendente.
  const openId = path[path.length - 1]!.id
  if (structure.sideBySide) return <SplitView key={openId} path={path} />
  const language = structure.language
  if (!language) return null

  // O painel ao lado (o Brainstorm, a gaveta do Commonplace ou os personagens) fica
  // fora da página da cena (que é recriada a cada cena e idioma): assim, trocar de
  // capítulo não recarrega o painel nem perde a rolagem dele. A caixa em volta existe
  // sempre (só a classe muda), para que abrir ou fechar o painel não recrie o editor,
  // que perderia o cursor e o desfazer. Os personagens usam a grade da gaveta.
  const layout = structure.brainstormOpen
    ? styles.withBrainstorm
    : structure.commonplaceOpen || structure.charactersOpen
      ? styles.withDrawer
      : styles.single
  return (
    <div className={layout}>
      <ScenePage key={`${openId}:${language}`} path={path} language={language} />
      {structure.brainstormOpen && <BrainstormPanel className={styles.brainstorm} />}
      {structure.commonplaceOpen && (
        <CommonplaceDrawer className={styles.drawer} onClose={() => structure.setCommonplaceOpen(false)} />
      )}
      {structure.charactersOpen && <CharactersPanel className={styles.drawer} />}
    </div>
  )
}

// Carrega o texto da cena e só então mostra o editor. Se o texto não puder
// ser lido, mostra o erro em vez de uma página em branco (que, salva, apagaria o texto).
function ScenePage({ path, language }: { path: StructureNode[]; language: Language }) {
  const text = useStoredText(language, path[path.length - 1]!.id)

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
