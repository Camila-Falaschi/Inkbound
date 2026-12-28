import type { DatabaseSync } from 'node:sqlite'
import type { Fragment, FragmentInput, Seed, SeedFragment, SeedInput, Tag } from '../../shared/library-data'

// SQL do banco da biblioteca (Stories Board e Commonplace). Sem regras: quem
// decide o que pode é o library-data-service.
//
// Os humores (mood, fragment_mood, seed_mood) ficam guardados no arquivo, mas não são
// mais lidos nem mudados (ajuste 4, 2026-12-14). O pull das quests saiu do arquivo na
// migração 8 (2026-12-17).

/** Fragmentos do Commonplace fora da lixeira. */
export function countFragments(db: DatabaseSync): number {
  const row = db.prepare('SELECT count(*) AS total FROM fragment WHERE deleted_at IS NULL').get() as {
    total: number
  }
  return row.total
}

/** Seeds no quadro: fora da lixeira e ainda não promovidas a livro. */
export function countSeedsOnBoard(db: DatabaseSync): number {
  const row = db
    .prepare('SELECT count(*) AS total FROM seed WHERE deleted_at IS NULL AND promoted_at IS NULL')
    .get() as { total: number }
  return row.total
}

// --- Fragmentos (Commonplace) ------------------------------------------------------

// Colunas do banco (snake_case) com os nomes que as telas usam (camelCase).
// As tags vêm numa lista em JSON ("[1,4]"), só as que estão fora da lixeira.
const FRAGMENT_COLUMNS = `id, kind, title, text, source, meaning, created_at AS createdAt, updated_at AS updatedAt,
  (SELECT json_group_array(tag_id) FROM (
     SELECT ft.tag_id FROM fragment_tag ft JOIN tag t ON t.id = ft.tag_id
     WHERE ft.fragment_id = fragment.id AND t.deleted_at IS NULL ORDER BY ft.tag_id
  )) AS tagIds`

type FragmentRow = Omit<Fragment, 'tagIds'> & { tagIds: string }

function toFragment(row: FragmentRow): Fragment {
  return { ...row, tagIds: JSON.parse(row.tagIds) as number[] }
}

/** O que vai para a tabela fragment ao criar ou mudar (as tags vão à parte). */
export type FragmentFields = Omit<FragmentInput, 'tagIds'> & { id: string }

/** Fragmentos fora da lixeira, os mais novos primeiro. */
export function listFragments(db: DatabaseSync): Fragment[] {
  // "rowid" desempata fragmentos criados no mesmo milissegundo: o último gravado vem antes.
  const rows = db
    .prepare(`SELECT ${FRAGMENT_COLUMNS} FROM fragment WHERE deleted_at IS NULL ORDER BY created_at DESC, rowid DESC`)
    .all() as unknown as FragmentRow[]
  return rows.map(toFragment)
}

export function getFragment(db: DatabaseSync, id: string): Fragment | null {
  const row = db.prepare(`SELECT ${FRAGMENT_COLUMNS} FROM fragment WHERE id = ?`).get(id) as FragmentRow | undefined
  return row ? toFragment(row) : null
}

export function insertFragment(db: DatabaseSync, fragment: FragmentFields, now: Date): void {
  const { id, kind, title, text, source, meaning } = fragment
  db.prepare(
    `INSERT INTO fragment (id, kind, title, text, source, meaning, created_at, updated_at)
     VALUES (:id, :kind, :title, :text, :source, :meaning, :now, :now)`
  ).run({ id, kind, title, text, source, meaning, now: now.toISOString() })
}

// As funções abaixo devolvem se acharam o fragmento no estado esperado
// ("changes" = quantas linhas o UPDATE mudou: 0 quer dizer que não achou).

/** Muda um fragmento fora da lixeira. A data de criação fica (o lugar no mural não muda). */
export function updateFragment(db: DatabaseSync, fragment: FragmentFields, now: Date): boolean {
  const { id, kind, title, text, source, meaning } = fragment
  const result = db
    .prepare(
      `UPDATE fragment SET kind = :kind, title = :title, text = :text, source = :source, meaning = :meaning,
         updated_at = :now
       WHERE id = :id AND deleted_at IS NULL`
    )
    .run({ id, kind, title, text, source, meaning, now: now.toISOString() })
  return Number(result.changes) > 0
}

/** Põe um fragmento na lixeira, com a data da exclusão. */
export function markFragmentDeleted(db: DatabaseSync, id: string, deletedAt: string): boolean {
  const result = db
    .prepare(
      `UPDATE fragment SET deleted_at = :deletedAt, updated_at = :deletedAt
       WHERE id = :id AND deleted_at IS NULL`
    )
    .run({ id, deletedAt })
  return Number(result.changes) > 0
}

/** Tira da lixeira, se a data da exclusão for a mesma (o Desfazer daquela exclusão). */
export function undeleteFragment(db: DatabaseSync, id: string, deletedAt: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE fragment SET deleted_at = NULL, updated_at = :now WHERE id = :id AND deleted_at = :deletedAt')
    .run({ id, deletedAt, now: now.toISOString() })
  return Number(result.changes) > 0
}

/**
 * Troca as tags de um fragmento pela lista dada. Números de tags que não existem mais são
 * deixados de lado. As ligações com tags na lixeira ficam, para o Desfazer da exclusão da tag.
 */
export function setFragmentTags(db: DatabaseSync, fragmentId: string, tagIds: readonly number[]): void {
  db.prepare(
    `DELETE FROM fragment_tag
     WHERE fragment_id = ? AND tag_id IN (SELECT id FROM tag WHERE deleted_at IS NULL)`
  ).run(fragmentId)
  const insert = db.prepare(
    `INSERT INTO fragment_tag (fragment_id, tag_id)
     SELECT ?, id FROM tag WHERE id = ? AND deleted_at IS NULL ON CONFLICT DO NOTHING`
  )
  for (const tagId of tagIds) insert.run(fragmentId, tagId)
}

// --- Tags (Commonplace) ------------------------------------------------------------

/** As tags fora da lixeira, na ordem em que foram criadas. */
export function listTags(db: DatabaseSync): Tag[] {
  const rows = db.prepare('SELECT id, name FROM tag WHERE deleted_at IS NULL ORDER BY id').all() as unknown as Tag[]
  return rows.map(({ id, name }) => ({ id, name }))
}

/** A tag (fora da lixeira) com esse nome, já sem maiúsculas nem acentos (tagKey). */
export function findTagByKey(db: DatabaseSync, key: string): Tag | null {
  const row = db.prepare('SELECT id, name FROM tag WHERE name_key = ? AND deleted_at IS NULL').get(key) as Tag | undefined
  return row ? { id: row.id, name: row.name } : null
}

export function insertTag(db: DatabaseSync, name: string, key: string, now: Date): Tag {
  const result = db
    .prepare('INSERT INTO tag (name, name_key, created_at) VALUES (?, ?, ?)')
    .run(name, key, now.toISOString())
  return { id: Number(result.lastInsertRowid), name }
}

export function updateTagName(db: DatabaseSync, id: number, name: string, key: string): boolean {
  const result = db
    .prepare('UPDATE tag SET name = ?, name_key = ? WHERE id = ? AND deleted_at IS NULL')
    .run(name, key, id)
  return Number(result.changes) > 0
}

/** Os fragmentos de uma tag (também os da lixeira) passam para a outra. */
export function moveTagFragments(db: DatabaseSync, id: number, intoId: number): void {
  db.prepare(
    `INSERT INTO fragment_tag (fragment_id, tag_id)
     SELECT fragment_id, ? FROM fragment_tag WHERE tag_id = ? ON CONFLICT DO NOTHING`
  ).run(intoId, id)
  db.prepare('DELETE FROM fragment_tag WHERE tag_id = ?').run(id)
}

export function markTagDeleted(db: DatabaseSync, id: number, deletedAt: string): boolean {
  const result = db.prepare('UPDATE tag SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL').run(deletedAt, id)
  return Number(result.changes) > 0
}

/** O nome (tagKey) de uma tag que está na lixeira desde essa data, ou null. */
export function deletedTagKey(db: DatabaseSync, id: number, deletedAt: string): string | null {
  const row = db.prepare('SELECT name_key AS key FROM tag WHERE id = ? AND deleted_at = ?').get(id, deletedAt)
  return (row as { key: string } | undefined)?.key ?? null
}

export function undeleteTag(db: DatabaseSync, id: number): void {
  db.prepare('UPDATE tag SET deleted_at = NULL WHERE id = ?').run(id)
}

// --- Stories Board ----------------------------------------------------------------------

// Colunas do banco (snake_case) com os nomes que as telas usam (camelCase). A seed
// vem junto com o resumo do conto, se a quest já foi aceita (LEFT JOIN: sem conto, NULL).
const SEED_COLUMNS = `s.id, s.number, s.title, s.premise, s.inspiration, s.size, s.created_at AS createdAt, s.updated_at AS updatedAt,
  st.word_count AS storyWords, st.created_at AS storyTakenAt`
const SEED_FROM = 'seed s LEFT JOIN seed_story st ON st.seed_id = s.id'

/** Uma linha da consulta da seed (os fragmentos ficam em outra tabela). */
type SeedRow = Omit<Seed, 'fragments' | 'story'> & {
  storyWords: number | null
  storyTakenAt: string | null
}

function toSeed({ storyWords, storyTakenAt, ...row }: SeedRow, fragments: SeedFragment[]): Seed {
  const story = storyTakenAt === null ? null : { wordCount: storyWords ?? 0, takenAt: storyTakenAt }
  return { ...row, fragments, story }
}

/** O que vai para a tabela seed ao criar ou mudar (os fragmentos vão à parte). */
export type SeedFields = Omit<SeedInput, 'fragmentIds'> & { id: string }

/**
 * As seeds do quadro (fora da lixeira e não promovidas a livro), cada uma com os seus
 * fragmentos. Ordem: pelo número (a Nº 01 primeiro; as novas entram no fim).
 */
export function listSeedsOnBoard(db: DatabaseSync): Seed[] {
  const rows = db
    .prepare(
      `SELECT ${SEED_COLUMNS} FROM ${SEED_FROM}
       WHERE s.deleted_at IS NULL AND s.promoted_at IS NULL
       ORDER BY s.number`
    )
    .all() as unknown as SeedRow[]

  // Os fragmentos anexados (fora da lixeira) de todas as seeds numa consulta só.
  const attached = db
    .prepare(
      `SELECT sf.seed_id AS seedId, f.id, f.kind, f.text, f.source, f.meaning
       FROM seed_fragment sf
       JOIN fragment f ON f.id = sf.fragment_id
       JOIN seed s ON s.id = sf.seed_id
       WHERE s.deleted_at IS NULL AND s.promoted_at IS NULL AND f.deleted_at IS NULL
       ORDER BY sf.seed_id, sf.position`
    )
    .all() as unknown as (SeedFragment & { seedId: string })[]
  const fragments = new Map<string, SeedFragment[]>()
  for (const { seedId, ...fragment } of attached) {
    fragments.set(seedId, [...(fragments.get(seedId) ?? []), fragment])
  }

  return rows.map((row) => toSeed(row, fragments.get(row.id) ?? []))
}

export function getSeed(db: DatabaseSync, id: string): Seed | null {
  const row = db.prepare(`SELECT ${SEED_COLUMNS} FROM ${SEED_FROM} WHERE s.id = ?`).get(id) as SeedRow | undefined
  if (!row) return null
  const fragments = db
    .prepare(
      `SELECT f.id, f.kind, f.text, f.source, f.meaning
       FROM seed_fragment sf JOIN fragment f ON f.id = sf.fragment_id
       WHERE sf.seed_id = ? AND f.deleted_at IS NULL
       ORDER BY sf.position`
    )
    .all(id) as unknown as SeedFragment[]
  return toSeed(row, fragments)
}

/** Se a seed está no quadro (existe, fora da lixeira e não promovida a livro). */
export function seedOnBoard(db: DatabaseSync, id: string): boolean {
  return Boolean(
    db.prepare('SELECT 1 FROM seed WHERE id = ? AND deleted_at IS NULL AND promoted_at IS NULL').get(id)
  )
}

/**
 * Prega uma seed nova. O número dela é o maior já usado mais 1, contando também as da
 * lixeira e as que viraram livro: um número nunca é reaproveitado.
 */
export function insertSeed(db: DatabaseSync, seed: SeedFields, now: Date): void {
  const { id, title, premise, inspiration, size } = seed
  db.prepare(
    `INSERT INTO seed (id, number, title, premise, inspiration, size, created_at, updated_at)
     VALUES (:id, (SELECT coalesce(max(number), 0) + 1 FROM seed), :title, :premise, :inspiration, :size, :now, :now)`
  ).run({ id, title, premise, inspiration, size, now: now.toISOString() })
}

/** Dos ids dados, os de fragmentos que existem e estão fora da lixeira. */
export function activeFragmentIds(db: DatabaseSync, ids: readonly string[]): Set<string> {
  const found = new Set<string>()
  const query = db.prepare('SELECT id FROM fragment WHERE id = ? AND deleted_at IS NULL')
  for (const id of ids) if (query.get(id)) found.add(id)
  return found
}

/**
 * Troca os fragmentos anexados a uma seed pela lista dada, guardando a ordem dela.
 * As ligações com fragmentos que estão na lixeira ficam: a tela não os mostra, e
 * o Desfazer da exclusão do fragmento precisa encontrá-las.
 */
export function setSeedFragments(db: DatabaseSync, seedId: string, fragmentIds: readonly string[]): void {
  db.prepare(
    `DELETE FROM seed_fragment
     WHERE seed_id = ? AND fragment_id IN (SELECT id FROM fragment WHERE deleted_at IS NULL)`
  ).run(seedId)
  const insert = db.prepare(
    'INSERT INTO seed_fragment (seed_id, fragment_id, position) VALUES (?, ?, ?) ON CONFLICT DO NOTHING'
  )
  fragmentIds.forEach((id, position) => insert.run(seedId, id, position))
}

// As funções abaixo devolvem se acharam a seed no quadro ("changes" = linhas mudadas).

/** Muda uma seed do quadro. O número fica (o lugar no quadro não muda). */
export function updateSeed(db: DatabaseSync, seed: SeedFields, now: Date): boolean {
  const { id, title, premise, inspiration, size } = seed
  const result = db
    .prepare(
      `UPDATE seed SET title = :title, premise = :premise, inspiration = :inspiration, size = :size, updated_at = :now
       WHERE id = :id AND deleted_at IS NULL AND promoted_at IS NULL`
    )
    .run({ id, title, premise, inspiration, size, now: now.toISOString() })
  return Number(result.changes) > 0
}

/** Põe uma seed na lixeira, com a data da exclusão. */
export function markSeedDeleted(db: DatabaseSync, id: string, deletedAt: string): boolean {
  const result = db
    .prepare(
      `UPDATE seed SET deleted_at = :deletedAt, updated_at = :deletedAt
       WHERE id = :id AND deleted_at IS NULL AND promoted_at IS NULL`
    )
    .run({ id, deletedAt })
  return Number(result.changes) > 0
}

/** "Promover a livro": a seed sai do quadro (não é apagada: fica marcada como promovida). */
export function markSeedPromoted(db: DatabaseSync, id: string, now: Date): boolean {
  const result = db
    .prepare(
      `UPDATE seed SET promoted_at = :now, updated_at = :now
       WHERE id = :id AND deleted_at IS NULL AND promoted_at IS NULL`
    )
    .run({ id, now: now.toISOString() })
  return Number(result.changes) > 0
}

/** Tira da lixeira, se a data da exclusão for a mesma (o Desfazer daquela exclusão). */
export function undeleteSeed(db: DatabaseSync, id: string, deletedAt: string, now: Date): boolean {
  const result = db
    .prepare('UPDATE seed SET deleted_at = NULL, updated_at = :now WHERE id = :id AND deleted_at = :deletedAt')
    .run({ id, deletedAt, now: now.toISOString() })
  return Number(result.changes) > 0
}

// --- Dias de escrita (a constelação da semana no Início) ---------------------------

/** Marca um dia ("2026-12-08") como dia de escrita. Marcar de novo não muda nada. */
export function insertWritingDay(db: DatabaseSync, day: string): void {
  db.prepare('INSERT OR IGNORE INTO writing_day (day) VALUES (?)').run(day)
}

/** Os dias de escrita a partir de um dia (inclusive), do mais antigo ao mais novo. */
export function writingDaysFrom(db: DatabaseSync, firstDay: string): string[] {
  const rows = db.prepare('SELECT day FROM writing_day WHERE day >= ? ORDER BY day').all(firstDay) as {
    day: string
  }[]
  return rows.map((row) => row.day)
}
