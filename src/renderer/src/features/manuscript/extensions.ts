import type { Schema } from '@tiptap/pm/model'
import { getSchema, type AnyExtension } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import type { RichTextDoc } from '../../../../shared/rich-text'
import { CommentMark, type CommentLookup } from '../comments/comment-mark'
import { ReferenceMark } from '../references/reference-mark'
import { EmDash } from './em-dash-extension'
import { LineEndCaret } from './line-end-caret'
import { SeparatorLine } from './separator-line'

// O que os editores de texto sabem fazer, e a conferência de que um texto gravado
// cabe neles antes de abrir o editor.

// O StarterKit traz um pacote pronto de extensões; aqui ficam só parágrafos,
// negrito, itálico, sublinhado, quebra de linha (Shift+Enter), a linha que separa
// ideias (desde o item 21; ela nasce dos cinco hífens, ver separator-line.ts) e
// desfazer/refazer.
// O resto fica desligado: um texto colado do Word ou do Google Docs mantém só o
// que está ligado aqui.
const STARTER_KIT = StarterKit.configure({
  blockquote: false,
  bulletList: false,
  code: false,
  codeBlock: false,
  heading: false,
  link: false,
  listItem: false,
  listKeymap: false,
  orderedList: false,
  strike: false,
  trailingNode: false
})

// Mais as marcas dos comentários (ver comments/comment-mark.ts) e das referências (ver
// references/reference-mark.ts): todo editor precisa conhecê-las, senão um texto com
// elas não abriria (ver fitsSchema). Sem a lista de comentários do texto, a marca do
// comentário não desenha destaque nenhum.
// Vale para o manuscrito, o conto e o histórico de versões; o Brainstorm usa estas
// mais a marca "usado no Cap. N" (ver brainstorm/reused-mark.ts).
// E os cinco hífens que viram a linha (ver separator-line.ts; vem antes do travessão
// para ver os hífens primeiro), o "--" que vira travessão (ver em-dash-extension.ts) e
// o cursor que fica no fim da linha depois de um espaço (ver line-end-caret.ts), que
// não mudam o que pode aparecer no texto: só o que acontece ao digitar.
export const EXTENSIONS: AnyExtension[] = [STARTER_KIT, CommentMark, ReferenceMark, SeparatorLine, EmDash, LineEndCaret]

/** As extensões do manuscrito com os comentários do texto aberto (destaque na cor do tipo). */
export function extensionsWithComments(lookup: CommentLookup): AnyExtension[] {
  return [STARTER_KIT, CommentMark.configure({ lookup }), ReferenceMark, SeparatorLine, EmDash, LineEndCaret]
}

/** As regras do texto do manuscrito (o que pode aparecer nele), tiradas das extensões. */
export const MANUSCRIPT_SCHEMA: Schema = getSchema(EXTENSIONS)

/**
 * Confere se um texto gravado cabe num editor (só usa parágrafos e formatação que
 * ele conhece). Isso importa porque o TipTap, ao receber um texto que não cabe,
 * abre uma página VAZIA sem avisar; salva por cima, ela apagaria o texto.
 * null (texto ainda vazio) sempre cabe.
 */
export function fitsSchema(doc: RichTextDoc | null, schema: Schema): boolean {
  if (!doc) return true
  try {
    schema.nodeFromJSON(doc).check()
    return true
  } catch {
    return false
  }
}

/** A mensagem quando um texto não cabe no editor. */
export const DOES_NOT_FIT_MESSAGE =
  'O texto usa uma formatação que este editor não conhece. Nada foi mudado no arquivo.'
