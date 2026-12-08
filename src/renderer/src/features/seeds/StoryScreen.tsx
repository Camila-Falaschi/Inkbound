import type { Editor } from '@tiptap/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { LANGUAGES, type Language } from '../../../../shared/book'
import { promotedBookTitle } from '../../../../shared/labels'
import type {
  OpenSeedStoryResult,
  PromoteSeedResult,
  Seed,
  SeedStory,
  SeedStoryDetails
} from '../../../../shared/library-data'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { CommonplaceIcon } from '../../components/icons'
import { PanelToggle } from '../../components/PanelToggle'
import { useToast } from '../../components/Toast'
import { LANGUAGE_NAMES } from '../../lib/format'
import { useNavigation } from '../../navigation/NavigationProvider'
import { CommonplaceDrawer } from '../commonplace/CommonplaceDrawer'
import { useLibrary } from '../library/LibraryProvider'
import { useLibraryData } from '../library/LibraryDataProvider'
import { EditorToolbar } from '../manuscript/EditorToolbar'
import { DOES_NOT_FIT_MESSAGE, fitsSchema, MANUSCRIPT_SCHEMA } from '../manuscript/extensions'
import { afterPendingSaves, registerOpenText, saveOpenText, trackSave } from '../manuscript/open-text'
import { paperClass, proseClass, SaveStatusLabel, TextBody, WordCount } from '../manuscript/TextParts'
import { useInsertTarget } from '../manuscript/useInsertTarget'
import { useAutosaveEditor } from '../manuscript/useSceneText'
import { seedName, SIZE_LABELS } from './labels'
import { SeedPanel } from './SeedPanel'
import styles from './StoryScreen.module.css'

// "Pegue essa quest" (design: SeedTaken.dc.html): o conto de uma seed, num editor
// leve, sem capítulos. Ocupa a janela toda, com a seed à esquerda (SeedPanel) e,
// quando aberta, a gaveta do Commonplace à direita (CommonplaceDrawer).
// Abrir a primeira vez aceita a quest (o conto nasce vazio); o papel continua no
// quadro, com as palavras do conto.
// O texto usa o editor e o salvamento automático do manuscrito (useAutosaveEditor);
// o título e o idioma são salvos à parte (useStoryDetails).

type Loaded = { status: 'loading' } | Extract<OpenSeedStoryResult, { status: 'ok' }> | { status: 'failed'; message: string }

/** O campo do título (o rótulo "CONTO" aponta para ele). */
const TITLE_ID = 'story-title'

export function StoryScreen({ seedId }: { seedId: string }) {
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })

  useEffect(() => {
    let current = true // ignora a resposta se a pessoa já saiu daqui
    void afterPendingSaves()
      .then(() => window.inkbound.openSeedStory(seedId))
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (!current) return
        // Como nas cenas: um texto que não cabe no editor mostra o erro, nunca uma página vazia.
        if (result.status === 'ok' && !fitsSchema(result.story.doc, MANUSCRIPT_SCHEMA)) {
          setLoaded({ status: 'failed', message: DOES_NOT_FIT_MESSAGE })
        } else {
          setLoaded(result)
        }
      })
    return () => {
      current = false
    }
  }, [seedId])

  if (loaded.status === 'loading') return null // é rápido; evita piscar uma folha vazia
  if (loaded.status === 'failed') {
    return (
      <div className={styles.screen}>
        <div className={styles.top}>
          <BackToBoard />
        </div>
        <p className={styles.failure} role="alert">
          Não foi possível abrir o conto. {loaded.message}
        </p>
      </div>
    )
  }
  return <StoryEditor seed={loaded.seed} story={loaded.story} />
}

function StoryEditor({ seed, story }: { seed: Seed; story: SeedStory }) {
  const details = useStoryDetails(seed.id, story)
  const { editor, status, words, isEmpty } = useAutosaveEditor({
    initialDoc: story.doc,
    saveDoc: (doc) => window.inkbound.saveSeedStoryText(seed.id, doc),
    lang: details.language,
    label: 'Texto do conto',
    className: proseClass
  })
  const promotion = usePromotion(seed, details.title)
  useInsertTarget(editor) // recebe os fragmentos da gaveta do Commonplace
  // A gaveta do Commonplace à direita (design: SeedTaken.dc.html). Começa fechada.
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <div className={styles.screenWithSeed} data-drawer={drawerOpen || undefined}>
      <SeedPanel seed={seed} story={story} onPromote={promotion.ask} promoting={promotion.busy} />
      {promotion.dialog}
      <div className={styles.screen}>
        <div className={styles.top}>
          {/* Como no design: o caminho aqui; o "← Stories Board" fica no painel da quest. */}
          <nav aria-label="Você está em" className={styles.path}>
            <span>Stories Board</span>
            <span aria-hidden="true">/</span>
            <span className={styles.here}>{seedName(seed)}</span>
          </nav>
          <div className={styles.meta}>
            <WordCount words={words} />
            <SaveStatusLabel status={status} />
            <PanelToggle
              icon={<CommonplaceIcon size={14} />}
              label="Commonplace"
              pressed={drawerOpen}
              titles={{ on: 'Fechar o Commonplace', off: 'Ver os fragmentos do Commonplace, para pôr no texto' }}
              onToggle={() => setDrawerOpen(!drawerOpen)}
            />
          </div>
        </div>

        <StoryWriting seed={seed} details={details} editor={editor} isEmpty={isEmpty} />
      </div>
      {drawerOpen && <CommonplaceDrawer onClose={() => setDrawerOpen(false)} />}
    </div>
  )
}

interface StoryWritingProps {
  seed: Seed
  details: ReturnType<typeof useStoryDetails>
  editor: Editor
  isEmpty: boolean
}

// A barra de formatação, a folha (título e texto) e o rodapé com o idioma.
function StoryWriting({ seed, details, editor, isEmpty }: StoryWritingProps) {
  return (
    <>
      <div className={styles.toolbarRow}>
        <EditorToolbar editor={editor} />
      </div>

      <div className={styles.paperArea}>
        <article className={`${paperClass} ${styles.page}`}>
          {/* "CONTO", "NOVELA"... (o tamanho da seed); sem tamanho ainda, "HISTÓRIA". */}
          <label htmlFor={TITLE_ID} className={styles.kind}>
            {(seed.size ? SIZE_LABELS[seed.size] : 'História').toUpperCase()}
          </label>
          <input
            id={TITLE_ID}
            className={styles.title}
            value={details.title}
            placeholder="Dê um nome — ou não, por enquanto"
            autoComplete="off"
            spellCheck
            lang={details.language}
            onChange={(event) => details.setTitle(event.target.value)}
            onBlur={() => void details.save()}
            onKeyDown={(event) => {
              // Enter grava o título e leva o cursor para o começo do texto.
              if (event.key === 'Enter') {
                event.preventDefault()
                void details.save()
                editor.commands.focus('start')
              }
            }}
          />
          <TextBody editor={editor} isEmpty={isEmpty} />
        </article>
      </div>

      <footer className={styles.footer}>
        <span>Um conto não precisa de capítulos. Se ele crescer, pode virar livro.</span>
        <label className={styles.language}>
          <span className={styles.visuallyHidden}>Idioma do conto</span>
          <select
            value={details.language}
            onChange={(event) => details.setLanguage(event.target.value as Language)}
            title="O idioma do texto: o corretor do Windows usa este (nada é traduzido)"
          >
            {LANGUAGES.map((language) => (
              <option key={language} value={language}>
                {LANGUAGE_NAMES[language]}
              </option>
            ))}
          </select>
        </label>
      </footer>
    </>
  )
}

/**
 * "Promover a livro": pergunta antes (promover não tem Desfazer) e, confirmado, salva
 * o que estiver pendente, cria o livro (todo o conteúdo vai para o Brainstorm dele,
 * ver promoteSeedToBook no processo principal) e abre o Brainstorm do livro novo,
 * com o cursor no fim do texto. A seed sai do quadro.
 */
function usePromotion(seed: Seed, typedTitle: string) {
  const { replace } = useNavigation()
  const showToast = useToast()
  const libraryData = useLibraryData()
  const library = useLibrary()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  // O mesmo título que o livro vai ganhar (com o que está escrito no campo agora).
  const title = promotedBookTitle(seed, { title: typedTitle })

  async function promote() {
    setBusy(true)
    // O livro nasce com tudo: antes, grava o texto e o título que ainda estiverem pendentes.
    const saved = await saveOpenText()
    await afterPendingSaves()
    const result: PromoteSeedResult = saved
      ? await window.inkbound
          .promoteSeed(seed.id)
          .catch((error: unknown) => ({ status: 'failed', message: String(error) }))
      : { status: 'failed', message: 'O conto não pôde ser salvo antes; nada foi promovido.' }
    setBusy(false)
    setAsking(false)
    if (result.status === 'failed') {
      showToast(`Não foi possível promover a livro. ${result.message}`, { tone: 'error' })
      return
    }
    void libraryData.reload() // a contagem do Stories Board na sidebar
    await library.reload() // o livro novo na estante
    // replace: a tela do conto sai do histórico (a seed não está mais no quadro), e o
    // "voltar" leva ao Stories Board.
    replace({ name: 'book', folderName: result.folderName, view: 'brainstorm', writeAtEnd: true })
    showToast(`“${result.title}” virou livro. O conto está no Brainstorm.`)
  }

  const dialog = asking && (
    <ConfirmDialog
      open
      title={`Promover “${title}” a livro?`}
      secondaryLabel="Agora não"
      onSecondary={() => setAsking(false)}
      confirmLabel="Promover a livro"
      busyLabel="Promovendo…"
      busy={busy}
      confirmVariant="primary"
      onConfirm={() => void promote()}
      onClose={() => !busy && setAsking(false)}
    >
      O conto vai para o Brainstorm do livro novo, junto com a ideia e os fragmentos, e a quest sai do quadro.
      Nome, autor e capa ficam para depois, em Editar livro.
    </ConfirmDialog>
  )

  return { ask: () => setAsking(true), busy, dialog }
}

/** "← Stories Board": volta ao quadro. Ao sair, o texto e o título pendentes são salvos. */
function BackToBoard() {
  const { navigate } = useNavigation()
  return (
    <button type="button" className={styles.back} onClick={() => navigate({ name: 'seeds' })}>
      ← Stories Board
    </button>
  )
}

/**
 * O título e o idioma do conto. O título é salvo ao sair do campo, com Enter, ao
 * sair da tela e antes de fechar a janela; o idioma, assim que muda.
 */
function useStoryDetails(seedId: string, story: SeedStory) {
  const showToast = useToast()
  const [title, setTitle] = useState(story.title)
  const [language, setLanguageState] = useState<Language>(story.language)
  // O que está gravado, e o que está na tela agora (para salvar só se mudou).
  const saved = useRef<SeedStoryDetails>({ title: story.title, language: story.language })
  const latest = useRef<SeedStoryDetails>({ title, language })
  latest.current = { title, language }

  const save = useCallback(async (): Promise<boolean> => {
    const next = { title: latest.current.title.trim(), language: latest.current.language }
    if (next.title === saved.current.title && next.language === saved.current.language) return true
    const saving = window.inkbound
      .saveSeedStoryDetails(seedId, next)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    trackSave(saving) // quem for ler o conto espera esta gravação (ver open-text.ts)
    const result = await saving
    if (result.status === 'failed') {
      showToast(`Não foi possível salvar o título do conto. ${result.message}`, { tone: 'error' })
      return false
    }
    saved.current = next
    // O campo mostra o título como ficou gravado (sem os espaços das pontas), se a
    // pessoa já saiu dele.
    if (document.activeElement?.id !== TITLE_ID) setTitle(next.title)
    return true
  }, [seedId, showToast])

  // Antes de fechar a janela (CloseGuard) e ao sair da tela, salva o que faltar.
  useEffect(() => registerOpenText(save), [save])
  useEffect(() => () => void save(), [save])

  function setLanguage(next: Language) {
    latest.current = { ...latest.current, language: next }
    setLanguageState(next)
    void save()
  }

  return { title, setTitle, language, setLanguage, save }
}
