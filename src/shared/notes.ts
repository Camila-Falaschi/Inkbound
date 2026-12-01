// Notas do livro, usadas pelos dois lados (ver a migração 014).
//
// Uma nota é um texto curto, do livro, que vale para os dois idiomas. A tela mostra as
// mais novas primeiro (pela criação: editar não muda o lugar do cartão).

export interface Note {
  id: string
  /** O texto. Vazio só enquanto ela começa a escrever (a tela descarta nota vazia). */
  body: string
  createdAt: string
  updatedAt: string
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
