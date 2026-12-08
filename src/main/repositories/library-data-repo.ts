import type { DatabaseSync } from 'node:sqlite'
import type { Fragment, FragmentInput, MoodCount, Seed, SeedFragment, SeedInput } from '../../shared/library-data'

// SQL do banco da biblioteca (Stories Board e Commonplace). Sem regras: quem
// decide o que pode é o library-data-service.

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
const FRAGMENT_COLUMNS = `id, kind, text, source, meaning, created_at AS createdAt, updated_at AS updatedAt`

/** Uma linha da tabela fragment (os humores ficam em outra tabela). */
type FragmentRow = Omit<Fragment, 'moods'>

/** O que vai para a tabela fragment ao criar ou mudar (os humores vão à parte). */
export type FragmentFields = Omit<FragmentInput, 'moods'> & { id: string }

/** Fragmentos fora da lixeira, os mais novos primeiro, cada um com os seus humores. */
export function listFragments(db: DatabaseSync): Fragment[] {
  // "rowid" desempata fragmentos criados no mesmo milissegundo: o último gravado vem antes.
  const rows = db
    .prepare(`SELECT ${FRAGMENT_COLUMNS} FROM fragment WHERE deleted_at IS NULL ORDER BY created_at DESC, rowid DESC`)
    .all() as unknown as FragmentRow[]

  // Os humores de todos os fragmentos numa consulta só, agrupados por fragmento.
  const links = db
    .prepare(
      `SELECT fm.fragment_id AS fragmentId, m.name
       FROM fragment_mood fm
       JOIN mood m ON m.id = fm.mood_id
       JOIN fragment f ON f.id = fm.fragment_id
       WHERE f.deleted_at IS NULL
       ORDER BY fm.fragment_id, fm.position`
    )
    .all() as { fragmentId: string; name: string }[]
  const moods = new Map<string, string[]>()
  for (const link of links) moods.set(link.fragmentId, [...(moods.get(link.fragmentId) ?? []), link.name])

  return rows.map((row) => ({ ...row, moods: moods.get(row.id) ?? [] }))
}

export function getFragment(db: DatabaseSync, id: string): Fragment | null {
  const row = db.prepare(`SELECT ${FRAGMENT_COLUMNS} FROM fragment WHERE id = ?`).get(id) as FragmentRow | undefined
  if (!row) return null
  const moods = db
    .prepare(
      `SELECT m.name FROM fragment_mood fm JOIN mood m ON m.id = fm.mood_id
       WHERE fm.fragment_id = ? ORDER BY fm.position`
    )
    .all(id) as { name: string }[]
  return { ...row, moods: moods.map((mood) => mood.name) }
}

export function insertFragment(db: DatabaseSync, fragment: FragmentFields, now: Date): void {
  const { id, kind, text, source, meaning } = fragment
  db.prepare(
    `INSERT INTO fragment (id, kind, text, source, meaning, created_at, updated_at)
     VALUES (:id, :kind, :text, :source, :meaning, :now, :now)`
  ).run({ id, kind, text, source, meaning, now: now.toISOString() })
}

// As funções abaixo devolvem se acharam o fragmento no estado esperado
// ("changes" = quantas linhas o UPDATE mudou: 0 quer dizer que não achou).

/** Muda um fragmento fora da lixeira. A data de criação fica (o lugar no mural não muda). */
export function updateFragment(db: DatabaseSync, fragment: FragmentFields, now: Date): boolean {
  const { id, kind, text, source, meaning } = fragment
  const result = db
    .prepare(
      `UPDATE fragment SET kind = :kind, text = :text, source = :source, meaning = :meaning, updated_at = :now
       WHERE id = :id AND deleted_at IS NULL`
    )
    .run({ id, kind, text, source, meaning, now: now.toISOString() })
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

// --- Humores ----------------------------------------------------------------------------

/** O número de um humor pelo nome (já arrumado). Se o humor ainda não existe, cria. */
export function moodId(db: DatabaseSync, name: string, now: Date): number {
  db.prepare('INSERT INTO mood (name, created_at) VALUES (?, ?) ON CONFLICT (name) DO NOTHING').run(
    name,
    now.toISOString()
  )
  const row = db.prepare('SELECT id FROM mood WHERE name = ?').get(name) as { id: number }
  return row.id
}

/** Troca os humores de um fragmento pela lista dada, guardando a ordem dela. */
export function setFragmentMoods(db: DatabaseSync, fragmentId: string, moodIds: readonly number[]): void {
  db.prepare('DELETE FROM fragment_mood WHERE fragment_id = ?').run(fragmentId)
  const insert = db.prepare('INSERT INTO fragment_mood (fragment_id, mood_id, position) VALUES (?, ?, ?)')
  moodIds.forEach((id, position) => insert.run(fragmentId, id, position))
}

/** Humores em uso: só os que têm algum fragmento fora da lixeira, com quantos são. */
export function moodCounts(db: DatabaseSync): MoodCount[] {
  return db
    .prepare(
      `SELECT m.name, count(*) AS count
       FROM mood m
       JOIN fragment_mood fm ON fm.mood_id = m.id
       JOIN fragment f ON f.id = fm.fragment_id
       WHERE f.deleted_at IS NULL
       GROUP BY m.id`
    )
    .all() as unknown as MoodCount[]
}

/**
 * Humores em uso em fragmentos fora da lixeira OU em seeds do quadro, com quantas vezes
 * cada um aparece (para as sugestões do campo de humor).
 */
export function moodUses(db: DatabaseSync): { name: string; uses: number }[] {
  return db
    .prepare(
      `SELECT m.name, count(*) AS uses
       FROM mood m
       JOIN (
         SELECT fm.mood_id FROM fragment_mood fm
         JOIN fragment f ON f.id = fm.fragment_id
         WHERE f.deleted_at IS NULL
         UNION ALL
         SELECT sm.mood_id FROM seed_mood sm
         JOIN seed s ON s.id = sm.seed_id
         WHERE s.deleted_at IS NULL AND s.promoted_at IS NULL
       ) used ON used.mood_id = m.id
       GROUP BY m.id`
    )
    .all() as { name: string; uses: number }[]
}

// --- Stories Board ----------------------------------------------------------------------

// Colunas do banco (snake_case) com os nomes que as telas usam (camelCase). A seed
// vem junto com o resumo do conto, se a quest já foi aceita (LEFT JOIN: sem conto, NULL).
const SEED_COLUMNS = `s.id, s.number, s.title, s.premise, s.size, s.pull, s.created_at AS createdAt, s.updated_at AS updatedAt,
  st.word_count AS storyWords, st.created_at AS storyTakenAt`
const SEED_FROM = 'seed s LEFT JOIN seed_story st ON st.seed_id = s.id'

/** Uma linha da consulta da seed (os humores e os fragmentos ficam em outras tabelas). */
type SeedRow = Omit<Seed, 'moods' | 'fragments' | 'story'> & {
  storyWords: number | null
  storyTakenAt: string | null
}

function toSeed({ storyWords, storyTakenAt, ...row }: SeedRow, moods: string[], fragments: SeedFragment[]): Seed {
  const story = storyTakenAt === null ? null : { wordCount: storyWords ?? 0, takenAt: storyTakenAt }
  return { ...row, moods, fragments, story }
}

/** O que vai para a tabela seed ao criar ou mudar (os humores vão à parte). */
export type SeedFields = Omit<SeedInput, 'moods' | 'fragmentIds'> & { id: string }

/**
 * As seeds do quadro (fora da lixeira e não promovidas a livro), cada uma com os seus
 * humores. Ordem: as que mais puxam primeiro; no mesmo pull, as mais novas primeiro.
 */
export function listSeedsOnBoard(db: DatabaseSync): Seed[] {
  const rows = db
    .prepare(
      `SELECT ${SEED_COLUMNS} FROM ${SEED_FROM}
       WHERE s.deleted_at IS NULL AND s.promoted_at IS NULL
       ORDER BY s.pull DESC, s.created_at DESC, s.rowid DESC`
    )
    .all() as unknown as SeedRow[]

  // Os humores de todas as seeds numa consulta só, agrupados por seed.
  const links = db
    .prepare(
      `SELECT sm.seed_id AS seedId, m.name
       FROM seed_mood sm
       JOIN mood m ON m.id = sm.mood_id
       JOIN seed s ON s.id = sm.seed_id
       WHERE s.deleted_at IS NULL AND s.promoted_at IS NULL
       ORDER BY sm.seed_id, sm.position`
    )
    .all() as { seedId: string; name: string }[]
  const moods = new Map<string, string[]>()
  for (const link of links) moods.set(link.seedId, [...(moods.get(link.seedId) ?? []), link.name])

  // Os fragmentos anexados (fora da lixeira), também numa consulta só.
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

  return rows.map((row) => toSeed(row, moods.get(row.id) ?? [], fragments.get(row.id) ?? []))
}

export function getSeed(db: DatabaseSync, id: string): Seed | null {
  const row = db.prepare(`SELECT ${SEED_COLUMNS} FROM ${SEED_FROM} WHERE s.id = ?`).get(id) as SeedRow | undefined
  if (!row) return null
  const moods = db
    .prepare(
      `SELECT m.name FROM seed_mood sm JOIN mood m ON m.id = sm.mood_id
       WHERE sm.seed_id = ? ORDER BY sm.position`
    )
    .all(id) as { name: string }[]
  const fragments = db
    .prepare(
      `SELECT f.id, f.kind, f.text, f.source, f.meaning
       FROM seed_fragment sf JOIN fragment f ON f.id = sf.fragment_id
       WHERE sf.seed_id = ? AND f.deleted_at IS NULL
       ORDER BY sf.position`
    )
    .all(id) as unknown as SeedFragment[]
  return toSeed(row, moods.map((mood) => mood.name), fragments)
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
  const { id, title, premise, size, pull } = seed
  db.prepare(
    `INSERT INTO seed (id, number, title, premise, size, pull, created_at, updated_at)
     VALUES (:id, (SELECT coalesce(max(number), 0) + 1 FROM seed), :title, :premise, :size, :pull, :now, :now)`
  ).run({ id, title, premise, size, pull, now: now.toISOString() })
}

/** Troca os humores de uma seed pela lista dada, guardando a ordem dela. */
export function setSeedMoods(db: DatabaseSync, seedId: string, moodIds: readonly number[]): void {
  db.prepare('DELETE FROM seed_mood WHERE seed_id = ?').run(seedId)
  const insert = db.prepare('INSERT INTO seed_mood (seed_id, mood_id, position) VALUES (?, ?, ?)')
  moodIds.forEach((id, position) => insert.run(seedId, id, position))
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

/** Muda uma seed do quadro. A data de criação fica (no mesmo pull, a ordem não muda). */
export function updateSeed(db: DatabaseSync, seed: SeedFields, now: Date): boolean {
  const { id, title, premise, size, pull } = seed
  const result = db
    .prepare(
      `UPDATE seed SET title = :title, premise = :premise, size = :size, pull = :pull, updated_at = :now
       WHERE id = :id AND deleted_at IS NULL AND promoted_at IS NULL`
    )
    .run({ id, title, premise, size, pull, now: now.toISOString() })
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
