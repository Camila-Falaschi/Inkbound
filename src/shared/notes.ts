// Notas do livro, usadas pelos dois lados (ver a migração 014).
//
// Uma nota é um texto curto, do livro, que vale para os dois idiomas. A tela mostra as
// mais novas primeiro (pela criação: editar não muda o lugar do cartão). Ela pode estar
// ligada a capítulos, personagens, eventos e lugares (migração 015).

/** As ligações de uma nota: os ids de cada tipo, na ordem em que foram ligados (fora da lixeira). */
export interface NoteLinks {
  chapterIds: string[]
  characterIds: string[]
  eventIds: string[]
  placeIds: string[]
}

/** Os tipos de ligação, na ordem em que aparecem no cartão e nos filtros. */
export const NOTE_LINK_KINDS = ['chapterIds', 'characterIds', 'eventIds', 'placeIds'] as const

export type NoteLinkKind = (typeof NOTE_LINK_KINDS)[number]

export interface Note extends NoteLinks {
  id: string
  /** O texto. Vazio só enquanto ela começa a escrever (a tela descarta nota vazia). */
  body: string
  createdAt: string
  updatedAt: string
}

/** O que o cartão manda para salvar: o texto e as ligações. */
export interface NoteInput extends NoteLinks {
  body: string
}

/** As mais novas primeiro (pela criação). */
export function compareNotes(a: Note, b: Note): number {
  return b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)
}

export type NoteListResult = { status: 'ok'; notes: Note[] } | { status: 'failed'; message: string }

export type SaveNoteResult = { status: 'saved'; note: Note } | { status: 'failed'; message: string }

/** Resposta ao excluir. deletedAt: a data da exclusão, para o Desfazer. */
export type TrashNoteResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

export type RestoreNoteResult = { status: 'restored' } | { status: 'failed'; message: string }
