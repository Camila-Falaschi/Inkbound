import { EditorContent, useEditor, type AnyExtension, type Editor } from '@tiptap/react'
import { Fragment } from 'react'
import type { Language } from '../../../../shared/book'
import type { StructureNode } from '../../../../shared/manuscript'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { AlertIcon, CheckIcon } from '../../components/icons'
import { formatNumber, plural } from '../../lib/format'
import { defaultLabel, paperLabel, visiblePath } from '../../lib/structure'
import { LanguageTabs } from './LanguageTabs'
import { EXTENSIONS } from './extensions'
import type { SaveStatus } from './useSceneText'
import styles from './TextParts.module.css'

// Peças do Manuscrito usadas pela folha única (SceneEditor), pelo modo lado a lado
// (SplitView), pelo histórico de versões e pelo Brainstorm.

interface TopBarProps {
  path: StructureNode[]
  /** Botões ao lado das abas de idioma, no centro (ex.: "Brainstorm"). */
  tools?: React.ReactNode
  /** Palavras e salvamento, à direita. */
  right?: React.ReactNode
  /** Classe a mais para a barra (ex.: o lugar dela numa grade). */
  className?: string
  /** Mostrar as abas de idioma no centro (no modo foco, não). */
  languageTabs?: boolean
}

/**
 * Barra de cima: onde a pessoa está à esquerda, abas de idioma (e o que vier em
 * "tools") no centro e, à direita, o que for passado em "right".
 */
export function TopBar({ path, tools, right, className, languageTabs = true }: TopBarProps) {
  const shown = visiblePath(path)
  return (
    <div className={className ? `${styles.topBar} ${className}` : styles.topBar}>
      {/* Como no design: "Parte I / Capítulo 1 / Cena 1" (sem a cena escondida). Interface em português. */}
      <nav aria-label="Você está em" className={styles.breadcrumb}>
        {shown.map((node, index) => (
          <Fragment key={node.id}>
            {index > 0 && <span aria-hidden="true">/</span>}
            <span className={index === shown.length - 1 ? styles.here : undefined}>{defaultLabel(node)}</span>
          </Fragment>
        ))}
      </nav>
      <div className={styles.center}>
        {languageTabs && <LanguageTabs />}
        {tools}
      </div>
      {right && <div className={styles.meta}>{right}</div>}
    </div>
  )
}

/** A mesma barra de cima, só com um título à esquerda (ex.: "Brainstorm"), sem abas de idioma. */
export function SimpleTopBar({ title, right, className }: { title: string; right?: React.ReactNode; className?: string }) {
  return (
    <div className={className ? `${styles.topBar} ${className}` : styles.topBar}>
      <span className={styles.breadcrumb}>
        <span className={styles.here}>{title}</span>
      </span>
      {right && <div className={styles.meta}>{right}</div>}
    </div>
  )
}

/** Classe da folha (papel com sombra). Cada tela completa com tamanho e margens. */
export const paperClass = styles.paper ?? ''

/** Classe do elemento editável (o texto em si). */
export const proseClass = styles.prose ?? ''

/**
 * Começo da folha, no idioma do texto: "CAPÍTULO 1" ou "CHAPTER 1", o título do
 * capítulo, o losango dourado e, quando as cenas aparecem, a linha da cena.
 */
export function PaperHeading({ path, language }: { path: StructureNode[]; language: Language }) {
  const chapter = path.find((node) => node.kind === 'chapter')
  const scene = path[path.length - 1]!
  const sceneHidden = visiblePath(path).length < path.length
  return (
    <>
      {chapter && <div className={styles.chapterLabel}>{paperLabel(chapter, language).toUpperCase()}</div>}
      {chapter?.title && <h1 className={styles.chapterTitle}>{chapter.title}</h1>}
      {chapter && <ChapterOrnament />}
      {!sceneHidden && (
        <p className={styles.sceneTitle}>
          {scene.title ? `${paperLabel(scene, language)} · ${scene.title}` : paperLabel(scene, language)}
        </p>
      )}
    </>
  )
}

/**
 * O losango dourado embaixo do título do capítulo (design de dezembro: é o único
 * enfeite da área de escrita). Dois fios finos, duas bolinhas e o losango no meio.
 */
function ChapterOrnament() {
  return (
    <svg className={styles.chapterOrnament} width="120" height="14" viewBox="0 0 120 14" aria-hidden="true">
      <path d="M4 7 L50 6.5 L50 7.5 Z M116 7 L70 6.5 L70 7.5 Z" />
      <path d="M60 1 L66 7 L60 13 L54 7 Z" />
      <circle cx="46" cy="7" r="1.4" />
      <circle cx="74" cy="7" r="1.4" />
    </svg>
  )
}

/** O texto: ocupa o resto da folha, com uma dica na página vazia ("Comece a escrever aqui."). */
export function TextBody({
  editor,
  isEmpty,
  hint = 'Comece a escrever aqui.'
}: {
  editor: Editor
  isEmpty: boolean
  hint?: string
}) {
  return (
    <div className={styles.body}>
      {isEmpty && (
        <p className={styles.emptyHint} aria-hidden="true">
          {hint}
        </p>
      )}
      <EditorContent editor={editor} className={styles.content} />
    </div>
  )
}

interface ReadOnlyTextProps {
  doc: RichTextDoc
  /** Nome do texto para leitores de tela (ex.: "Texto da versão (só leitura)"). */
  label: string
  /** Idioma do texto (atributo lang do HTML), se for conhecido. */
  lang?: string
  /** Classe CSS em volta do texto. */
  className?: string
}

interface ReadOnlyEditorOptions extends Omit<ReadOnlyTextProps, 'className'> {
  /**
   * O que o editor sabe mostrar (padrão: o do manuscrito). Fica o mesmo durante a
   * vida do editor. O texto já deve ter sido conferido com ele (fitsSchema).
   */
  extensions?: AnyExtension[]
}

/**
 * Um editor TipTap que só mostra o texto, com a mesma formatação do editor normal
 * (para quem precisa do editor em si, como o painel do Brainstorm).
 * O texto não muda pela pessoa, mas pode mudar pelo programa (ex.: marcar um trecho).
 */
export function useReadOnlyEditor({ doc, label, lang, extensions = EXTENSIONS }: ReadOnlyEditorOptions): Editor {
  const attributes: Record<string, string> = { class: proseClass, 'aria-label': label }
  if (lang) attributes['lang'] = lang
  return useEditor({
    extensions,
    content: doc,
    editable: false,
    editorProps: { attributes }
  })
}

/**
 * Um texto com a mesma formatação do editor, mas sem poder editar (histórico de
 * versões). Dá para selecionar e copiar.
 * Quem usa recria o componente (com "key") para mostrar outro texto.
 */
export function ReadOnlyText({ doc, label, lang, className }: ReadOnlyTextProps) {
  const editor = useReadOnlyEditor({ doc, label, lang })
  return <EditorContent editor={editor} className={className} />
}

/** "1.234 palavras" */
export function WordCount({ words }: { words: number }) {
  return (
    <span>
      {formatNumber(words)} {plural(words, 'palavra', 'palavras')}
    </span>
  )
}

/** Situação do salvamento (como o "Saved" do design). */
export function SaveStatusLabel({ status }: { status: SaveStatus }) {
  let content: React.ReactNode
  if (status === 'saved') {
    content = (
      <>
        <span className={styles.savedIcon}>
          <CheckIcon size={13} />
        </span>
        Salvo
      </>
    )
  } else if (status === 'saving') {
    content = 'Salvando…'
  } else if (status === 'unsaved') {
    content = 'Alterações não salvas'
  } else {
    content = (
      <>
        <AlertIcon size={13} />
        Não foi possível salvar
      </>
    )
  }
  return (
    <span
      role="status"
      className={styles.status}
      data-status={status}
      title={status === 'saved' ? undefined : 'Ctrl+S salva agora'}
    >
      {content}
    </span>
  )
}
