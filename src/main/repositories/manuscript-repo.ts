import type { DatabaseSync } from 'node:sqlite'
import type { ItemKind } from '../../shared/manuscript'

// SQL das tabelas manuscript_item e item_text. Sem regras: quem decide o que
// pode (cena só dentro de capítulo, transações...) é o manuscript-service.
//
// Nota sobre "parent_id IS :parentId": com "=", comparar com NULL nunca dá
// verdadeiro no SQL. "IS" funciona tanto para NULL (raiz) quanto para um id.

export interface ItemRow {
  id: string
  parent_id: string | null
  kind: ItemKind
  position: number
  deleted_at: string | null
}

export function getItem(db: DatabaseSync, id: string): ItemRow | null {
  const row = db
    .prepare('SELECT id, parent_id, kind, position, deleted_at FROM manuscript_item WHERE id = ?')
    .get(id) as ItemRow | undefined
  return row ?? null
}

/** Próxima posição livre entre os filhos de um pai (conta também os excluídos, para o Desfazer). */
export function nextPosition(db: DatabaseSync, parentId: string | null): number {
  const row = db
    .prepare('SELECT max(position) AS last FROM manuscript_item WHERE parent_id IS :parentId')
    .get({ parentId }) as { last: number | null }
  return row.last === null ? 0 : row.last + 1
}

export function insertItem(
  db: DatabaseSync,
  item: { id: string; parentId: string | null; kind: ItemKind; position: number },
  now: Date
): void {
  db.prepare(
    `INSERT INTO manuscript_item (id, parent_id, kind, position, created_at, updated_at)
     VALUES (:id, :parentId, :kind, :position, :now, :now)`
  ).run({ ...item, now: now.toISOString() })
}

/** Filhos não excluídos de um pai, na ordem. */
export function activeChildren(db: DatabaseSync, parentId: string | null): ItemRow[] {
  return db
    .prepare(
      `SELECT id, parent_id, kind, position, deleted_at FROM manuscript_item
       WHERE parent_id IS :parentId AND deleted_at IS NULL
       ORDER BY position`
    )
    .all({ parentId }) as unknown as ItemRow[]
}

export function setPlace(db: DatabaseSync, id: string, parentId: string | null, position: number, now: Date): void {
  db.prepare(
    'UPDATE manuscript_item SET parent_id = :parentId, position = :position, updated_at = :now WHERE id = :id'
  ).run({ id, parentId, position, now: now.toISOString() })
}

// "WITH RECURSIVE" monta a lista do item e de todos os que estão dentro dele
// (capítulo → cenas; parte → capítulos → cenas), em qualquer profundidade.
const SUBTREE = `
  WITH RECURSIVE subtree(id) AS (
    SELECT id FROM manuscript_item WHERE id = :id
    UNION ALL
    SELECT child.id FROM manuscript_item child JOIN subtree ON child.parent_id = subtree.id
  )`

/** Marca o item e tudo dentro dele como excluído (lixeira), com a mesma data. */
export function markSubtreeDeleted(db: DatabaseSync, id: string, deletedAt: string): void {
  db.prepare(
    `${SUBTREE}
     UPDATE manuscript_item SET deleted_at = :deletedAt, updated_at = :deletedAt
     WHERE id IN (SELECT id FROM subtree) AND deleted_at IS NULL`
  ).run({ id, deletedAt })
}

/**
 * Desfaz a exclusão: só o que foi excluído naquele mesmo momento (mesma data).
 * Uma cena que já estava na lixeira antes de o capítulo ser excluído continua lá.
 */
export function restoreSubtree(db: DatabaseSync, id: string, deletedAt: string, now: Date): void {
  db.prepare(
    `${SUBTREE}
     UPDATE manuscript_item SET deleted_at = NULL, updated_at = :now
     WHERE id IN (SELECT id FROM subtree) AND deleted_at = :deletedAt`
  ).run({ id, deletedAt, now: now.toISOString() })
}

/** Grava o título de um idioma. Se a linha daquele idioma ainda não existe, cria ("upsert"). */
export function upsertTitle(db: DatabaseSync, id: string, language: string, title: string, now: Date): void {
  db.prepare(
    `INSERT INTO item_text (item_id, language, title, updated_at) VALUES (:id, :language, :title, :now)
     ON CONFLICT (item_id, language) DO UPDATE SET title = excluded.title, updated_at = excluded.updated_at`
  ).run({ id, language, title, now: now.toISOString() })
}

export interface StructureRow {
  id: string
  parent_id: string | null
  kind: ItemKind
  title: string
  word_count: number
}

/**
 * Todos os itens não excluídos, com título e palavras de um idioma.
 * LEFT JOIN: um item sem texto naquele idioma ainda aparece (com título '' e 0 palavras).
 */
export function structureRows(db: DatabaseSync, language: string): StructureRow[] {
  return db
    .prepare(
      `SELECT item.id, item.parent_id, item.kind,
              coalesce(text.title, '') AS title, coalesce(text.word_count, 0) AS word_count
       FROM manuscript_item item
       LEFT JOIN item_text text ON text.item_id = item.id AND text.language = :language
       WHERE item.deleted_at IS NULL
       ORDER BY item.position`
    )
    .all({ language }) as unknown as StructureRow[]
}

export function countActive(db: DatabaseSync, kind: ItemKind): number {
  const row = db
    .prepare('SELECT count(*) AS total FROM manuscript_item WHERE kind = ? AND deleted_at IS NULL')
    .get(kind) as { total: number }
  return row.total
}

/** Soma das palavras das cenas não excluídas, num idioma. */
export function sceneWords(db: DatabaseSync, language: string): number {
  const row = db
    .prepare(
      `SELECT coalesce(sum(text.word_count), 0) AS total
       FROM item_text text JOIN manuscript_item item ON item.id = text.item_id
       WHERE item.kind = 'scene' AND item.deleted_at IS NULL AND text.language = ?`
    )
    .get(language) as { total: number }
  return row.total
}

export interface TextRow {
  title: string
  body: string | null
  word_count: number
  updated_at: string
}

/** O título e o texto de um item num idioma; null se ainda não há linha daquele idioma. */
export function getText(db: DatabaseSync, id: string, language: string): TextRow | null {
  const row = db
    .prepare('SELECT title, body, word_count, updated_at FROM item_text WHERE item_id = ? AND language = ?')
    .get(id, language) as TextRow | undefined
  return row ?? null
}

/** O texto de cena salvo por último no livro (em qualquer idioma), com palavras e fora da lixeira. */
export function latestSceneText(
  db: DatabaseSync
): { item_id: string; language: string; body: string; updated_at: string } | null {
  const row = db
    .prepare(
      `SELECT text.item_id, text.language, text.body, text.updated_at
       FROM item_text text
       JOIN manuscript_item item ON item.id = text.item_id
       WHERE item.kind = 'scene' AND item.deleted_at IS NULL AND text.body IS NOT NULL AND text.word_count > 0
       ORDER BY text.updated_at DESC
       LIMIT 1`
    )
    .get() as { item_id: string; language: string; body: string; updated_at: string } | undefined
  return row ?? null
}

/** Quando um texto do livro foi salvo por último (ISO 8601), em qualquer cena e idioma. Nenhum: null. */
export function latestBodySavedAt(db: DatabaseSync): string | null {
  const row = db.prepare('SELECT MAX(updated_at) AS at FROM item_text WHERE body IS NOT NULL').get() as
    | { at: string | null }
    | undefined
  return row?.at ?? null
}

/** Grava o texto (JSON do editor) e as palavras de um idioma. Cria a linha se ainda não existe. */
export function upsertBody(
  db: DatabaseSync,
  id: string,
  language: string,
  body: string,
  wordCount: number,
  now: Date
): void {
  db.prepare(
    `INSERT INTO item_text (item_id, language, body, word_count, updated_at)
     VALUES (:id, :language, :body, :wordCount, :now)
     ON CONFLICT (item_id, language) DO UPDATE
     SET body = excluded.body, word_count = excluded.word_count, updated_at = excluded.updated_at`
  ).run({ id, language, body, wordCount, now: now.toISOString() })
}

// Como SUBTREE, mas só com os itens de dentro que estão no mesmo estado:
// - deletedAt null: os ativos (o que já estava na lixeira fica de fora);
// - deletedAt preenchido: os que foram excluídos junto, naquela mesma exclusão.
// ("IS" compara tanto com NULL quanto com uma data.)
const SAME_STATE_SUBTREE = `
  WITH RECURSIVE subtree(id) AS (
    SELECT id FROM manuscript_item WHERE id = :id
    UNION ALL
    SELECT child.id FROM manuscript_item child JOIN subtree ON child.parent_id = subtree.id
    WHERE child.deleted_at IS :deletedAt
  )`

/**
 * Quantos itens de cada tipo há no item e dentro dele (contando o próprio item).
 * deletedAt null = só os ativos; uma data = os excluídos naquela exclusão.
 */
export function subtreeKindCounts(
  db: DatabaseSync,
  id: string,
  deletedAt: string | null = null
): { kind: ItemKind; total: number }[] {
  return db
    .prepare(
      `${SAME_STATE_SUBTREE}
       SELECT item.kind, count(*) AS total
       FROM subtree JOIN manuscript_item item ON item.id = subtree.id
       GROUP BY item.kind`
    )
    .all({ id, deletedAt }) as unknown as { kind: ItemKind; total: number }[]
}

/** Palavras das cenas do item e de dentro dele, por idioma (só idiomas com palavras). deletedAt: como acima. */
export function subtreeWords(
  db: DatabaseSync,
  id: string,
  deletedAt: string | null = null
): { language: string; words: number }[] {
  return db
    .prepare(
      `${SAME_STATE_SUBTREE}
       SELECT text.language, sum(text.word_count) AS words
       FROM subtree
       JOIN manuscript_item item ON item.id = subtree.id
       JOIN item_text text ON text.item_id = item.id
       WHERE item.kind = 'scene'
       GROUP BY text.language
       HAVING sum(text.word_count) > 0`
    )
    .all({ id, deletedAt }) as unknown as { language: string; words: number }[]
}

export interface TrashRow {
  id: string
  parent_id: string | null
  kind: ItemKind
  deleted_at: string
}

/**
 * As exclusões que dá para restaurar: itens na lixeira cujo "pai" está ativo
 * (ou que estavam na raiz), da mais recente para a mais antiga. O que foi
 * excluído junto com o pai não aparece sozinho: volta com ele. E o que estava
 * na lixeira dentro de um pai que também foi excluído só aparece depois que o pai voltar.
 */
export function trashRoots(db: DatabaseSync): TrashRow[] {
  return db
    .prepare(
      `SELECT item.id, item.parent_id, item.kind, item.deleted_at
       FROM manuscript_item item
       LEFT JOIN manuscript_item parent ON parent.id = item.parent_id
       WHERE item.deleted_at IS NOT NULL AND (item.parent_id IS NULL OR parent.deleted_at IS NULL)
       ORDER BY item.deleted_at DESC, item.position`
    )
    .all() as unknown as TrashRow[]
}

/** Filhos de um item no mesmo estado (ativos, ou da mesma exclusão), na ordem. */
export function childrenInState(db: DatabaseSync, parentId: string, deletedAt: string | null): ItemRow[] {
  return db
    .prepare(
      `SELECT id, parent_id, kind, position, deleted_at FROM manuscript_item
       WHERE parent_id = :parentId AND deleted_at IS :deletedAt
       ORDER BY position`
    )
    .all({ parentId, deletedAt }) as unknown as ItemRow[]
}

/**
 * Quando os textos do livro foram salvos (ISO 8601), pelo que o arquivo guarda: a data do
 * texto atual de cada cena e a das versões automáticas, que nascem num salvamento. Não são
 * todos os salvamentos: o primeiro de um texto, por exemplo, não guarda versão. Inclui o
 * que está na lixeira.
 */
export function textSavedTimes(db: DatabaseSync): string[] {
  const rows = db
    .prepare(
      `SELECT created_at AS at FROM text_version WHERE reason = 'auto'
       UNION SELECT updated_at FROM item_text WHERE body IS NOT NULL`
    )
    .all() as { at: string }[]
  return rows.map((row) => row.at)
}
