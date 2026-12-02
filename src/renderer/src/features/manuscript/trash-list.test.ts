import { describe, expect, it } from 'vitest'
import type { TrashEntry } from '../../../../shared/manuscript'
import type { TrashedRecord } from '../../../../shared/trash'
import { filterTrash, recordDetail, recordTitle, trashLines } from './trash-list'

const chapter = { id: 'c1', kind: 'chapter', title: 'O Começo', deletedAt: '2026-12-01T10:02:00Z' } as TrashEntry
const kael: TrashedRecord = { kind: 'character', id: 'k', label: 'Kael', detail: 'Irmão', deletedAt: '2026-12-01T10:03:00Z' }
const war: TrashedRecord = { kind: 'event', id: 'e', label: '', detail: 'Ano -300', deletedAt: '2026-12-01T10:01:00Z' }
const comment: TrashedRecord = { kind: 'comment', id: 'm', label: 'Mais sutil', detail: 'O quarto', deletedAt: '2026-12-01T10:00:00Z' }

describe('lixeira: a lista', () => {
  it('tudo junto, o mais recente primeiro', () => {
    const lines = trashLines([chapter], [comment, kael, war])
    expect(lines.map((line) => (line.type === 'item' ? line.entry.id : line.record.id))).toEqual(['k', 'c1', 'e', 'm'])
  })

  it('os filtros: a estrutura junta partes, capítulos e cenas', () => {
    const lines = trashLines([chapter], [comment, kael, war])
    const ids = (filter: Parameters<typeof filterTrash>[1]) =>
      filterTrash(lines, filter).map((line) => (line.type === 'item' ? line.entry.id : line.record.id))
    expect(ids('structure')).toEqual(['c1'])
    expect(ids('character')).toEqual(['k'])
    expect(ids(null)).toHaveLength(4)
  })

  it('o título e a linha a mais de cada tipo', () => {
    expect([recordTitle(kael), recordTitle(war), recordTitle(comment)]).toEqual([
      'Personagem · Kael',
      'Evento sem título',
      'Comentário · Mais sutil'
    ])
    expect([recordDetail(kael), recordDetail(war), recordDetail(comment)]).toEqual(['Irmão', 'Ano -300', 'No trecho “O quarto”'])
  })
})
