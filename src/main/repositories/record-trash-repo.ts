import type { DatabaseSync } from 'node:sqlite'
import type { Language } from '../../shared/book'

// SQL da Lixeira para personagens, lugares, eventos, notas e comentários (etapa D1):
// só leitura do que está com deleted_at preenchido. Restaurar usa os serviços de cada um.

export interface TrashedRow {
  id: string
  label: string
  detail: string
  deletedAt: string
}

export function trashedCharacters(db: DatabaseSync): TrashedRow[] {
  return db
    .prepare('SELECT id, name AS label, role AS detail, deleted_at AS deletedAt FROM character WHERE deleted_at IS NOT NULL')
    .all() as unknown as TrashedRow[]
}

export function trashedPlaces(db: DatabaseSync): TrashedRow[] {
  return db
    .prepare('SELECT id, name AS label, kind AS detail, deleted_at AS deletedAt FROM place WHERE deleted_at IS NOT NULL')
    .all() as unknown as TrashedRow[]
}

/** Os eventos: detail = o ano (como texto), para a tela dizer "Ano 21". */
export function trashedEvents(db: DatabaseSync): TrashedRow[] {
  return db
    .prepare(
      `SELECT id, title AS label, CAST(year AS TEXT) AS detail, deleted_at AS deletedAt
       FROM timeline_event WHERE deleted_at IS NOT NULL`
    )
    .all() as unknown as TrashedRow[]
}

/**
 * As notas com algum texto: uma nota que ficou vazia é descartada sozinha (N1) e não
 * tem nada para recuperar; ela continua guardada, só não aparece na Lixeira.
 */
export function trashedNotes(db: DatabaseSync): TrashedRow[] {
  return db
    .prepare(
      `SELECT id, body AS label, '' AS detail, deleted_at AS deletedAt
       FROM note WHERE deleted_at IS NOT NULL AND trim(body) <> ''`
    )
    .all() as unknown as TrashedRow[]
}

/** As ilustrações (D8a): o nome. */
export function trashedIllustrations(db: DatabaseSync): TrashedRow[] {
  return db
    .prepare("SELECT id, name AS label, '' AS detail, deleted_at AS deletedAt FROM illustration WHERE deleted_at IS NOT NULL")
    .all() as unknown as TrashedRow[]
}

/** Os comentários de um idioma (como a tela de Comentários): detail = o trecho comentado. */
export function trashedComments(db: DatabaseSync, language: Language): TrashedRow[] {
  return db
    .prepare(
      `SELECT id, body AS label, quote AS detail, deleted_at AS deletedAt
       FROM comment WHERE deleted_at IS NOT NULL AND language = ?`
    )
    .all(language) as unknown as TrashedRow[]
}
