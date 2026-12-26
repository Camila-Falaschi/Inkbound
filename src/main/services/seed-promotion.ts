import { fragmentLine, inspirationList } from '../../shared/labels'
import type { Seed, SeedStory } from '../../shared/library-data'
import { SEPARATOR_LINE, type RichTextDoc, type RichTextNode } from '../../shared/rich-text'
import { separatedParts } from '../../shared/separator-text'

// O título do livro (promotedBookTitle) mora em src/shared/labels.ts: a tela também usa.
export { promotedBookTitle, UNTITLED_BOOK } from '../../shared/labels'

// "Promover a livro" (S5): o que o livro novo recebe. Funções puras, sem banco
// (testes em seed-promotion.test.ts); quem grava é o library-data-service.
//
// O Brainstorm do livro novo, de cima para baixo:
//   Ideia: Um faroleiro recebe cartas endereçadas ao mar.     ← em itálico, como notas
//   Inspiração: A música que tocava.                          ← uma por inspiração anotada
//   Fragmento: “Você não abre a correspondência do mar.”     ← um por fragmento anexado
//   O texto do conto, com a formatação (uma quest antiga pode ter um conto começado).
// Sem conto, um parágrafo vazio no fim: o livro abre com o cursor ali, e o que ela
// escreve não sai em itálico como as notas.
// O Manuscrito começa vazio, como em todo livro.

/** O texto do Brainstorm do livro novo: as notas da seed (ideia, inspiração e fragmentos) e depois o conto. */
export function brainstormFromSeed(
  seed: Pick<Seed, 'title' | 'premise' | 'inspiration' | 'fragments'>,
  story: Pick<SeedStory, 'doc'> | null
): RichTextDoc {
  const notes = [
    ...labeled(seed.title ? `Ideia (${seed.title}):` : 'Ideia:', seed.premise, (part) => part.replace(/\s+/g, ' ').trim()),
    ...inspirationList(seed.inspiration).map((line) => note(`Inspiração: ${line}`)),
    ...seed.fragments.flatMap((fragment) => labeled('Fragmento:', fragmentLine(fragment)))
  ]
  // Os parágrafos do conto, sem os vazios (um conto que ainda não tem texto só traz as notas).
  const text = (story?.doc?.content ?? []).filter((block) => (block.content ?? []).length > 0)
  return { type: 'doc', content: [...notes, ...(text.length > 0 ? text : [{ type: 'paragraph' }])] }
}

// Um texto da quest com o rótulo na frente ("Ideia: ..."). A fileira que separa ideias
// (ver shared/separator-text.ts) vira a linha do editor, entre dois parágrafos.
function labeled(label: string, text: string, tidy = (part: string) => part): RichTextNode[] {
  const [first = null, ...others] = separatedParts(text)
  const start = first === null ? [note(label), { type: SEPARATOR_LINE }] : [note(`${label} ${tidy(first)}`)]
  return [...start, ...others.map((part) => (part === null ? { type: SEPARATOR_LINE } : note(tidy(part))))]
}

// Um parágrafo em itálico.
function note(text: string): RichTextNode {
  return { type: 'paragraph', content: [{ type: 'text', text, marks: [{ type: 'italic' }] }] }
}
