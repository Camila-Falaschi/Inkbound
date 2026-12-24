import { fragmentLine, inspirationList } from '../../shared/labels'
import type { Seed, SeedStory } from '../../shared/library-data'
import type { RichTextDoc, RichTextNode } from '../../shared/rich-text'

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
  const premise = seed.premise.replace(/\s+/g, ' ').trim()
  const notes = [
    note(seed.title ? `Ideia (${seed.title}): ${premise}` : `Ideia: ${premise}`),
    ...inspirationList(seed.inspiration).map((line) => note(`Inspiração: ${line}`)),
    ...seed.fragments.map((fragment) => note(`Fragmento: ${fragmentLine(fragment)}`))
  ]
  // Os parágrafos do conto, sem os vazios (um conto que ainda não tem texto só traz as notas).
  const text = (story?.doc?.content ?? []).filter((block) => (block.content ?? []).length > 0)
  return { type: 'doc', content: [...notes, ...(text.length > 0 ? text : [{ type: 'paragraph' }])] }
}

// Um parágrafo em itálico.
function note(text: string): RichTextNode {
  return { type: 'paragraph', content: [{ type: 'text', text, marks: [{ type: 'italic' }] }] }
}
