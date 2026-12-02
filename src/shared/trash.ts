// O resto da Lixeira do livro (etapa D1): personagens, lugares, eventos, notas e
// comentários excluídos. (As partes, capítulos e cenas têm o seu próprio formato: ver
// TrashEntry em shared/manuscript.ts.) Nada é apagado para sempre: restaurar usa a data
// da exclusão, como o Desfazer.

export type RecordKind = 'character' | 'place' | 'event' | 'note' | 'comment' | 'illustration'

export interface TrashedRecord {
  kind: RecordKind
  id: string
  /** O nome (personagem, lugar), o título (evento) ou o começo do texto (nota, comentário). */
  label: string
  /** Mais uma linha: o papel, o tipo, "Ano 21" (com a palavra do livro), o trecho comentado ('' = nada). */
  detail: string
  deletedAt: string
}

export type TrashedRecordsResult = { status: 'ok'; records: TrashedRecord[] } | { status: 'failed'; message: string }

export type RestoreRecordResult = { status: 'restored' } | { status: 'failed'; message: string }
