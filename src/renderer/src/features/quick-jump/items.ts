import { withoutSeparators } from '../../../../shared/separator-text'
import { characterName, type BookCharacter } from '../../../../shared/characters'
import type { Note } from '../../../../shared/notes'
import { placeName, type Place } from '../../../../shared/places'
import type { TextHit } from '../../../../shared/quick-jump'
import { eventTitle, yearText, type TimelineEvent } from '../../../../shared/timeline'
import { matchesSearch } from '../../lib/search'
import type { ReferenceTarget } from '../references/targets'

// O que a busca rápida (Ctrl+K, etapa D2) mostra: os nomes (capítulos, cenas,
// personagens, lugares, eventos, notas), achados aqui mesmo, e os trechos do texto,
// achados pelo main. Funções puras: cada item diz para onde vai, e a tela navega.

/** Para onde um item leva. */
export type JumpTarget =
  | { view: 'manuscript'; sceneId: string; findText?: string; findParagraph?: number }
  | { view: 'characters'; characterId: string }
  | { view: 'places'; placeId: string }
  | { view: 'timeline'; eventId: string }
  | { view: 'notes' }

export interface JumpItem {
  key: string
  label: string
  /** À direita: o tipo ("Personagem") ou onde está ("Cap. 3 · Cena 2"). */
  hint: string
  /** O trecho do texto (mostrado entre aspas, em itálico). */
  isText?: boolean
  target: JumpTarget
}

/** Quantos nomes aparecem, no máximo (os trechos do texto vêm depois). */
export const MAX_NAMES = 8

export interface JumpData {
  /** Capítulos e cenas, na ordem do livro (a mesma lista do "Ligar o trecho a"). */
  targets: ReferenceTarget[]
  characters: BookCharacter[]
  places: Place[]
  events: TimelineEvent[]
  notes: Note[]
  /** A palavra do ano do livro ('' = "Ano"), para "Evento · Era 7". */
  yearWord: string
}

/** Os nomes com a busca, na ordem: capítulos e cenas, personagens, lugares, eventos, notas. */
export function nameItems(data: JumpData, query: string): JumpItem[] {
  if (query.trim() === '') return []
  const items: JumpItem[] = []
  for (const target of data.targets) {
    if (target.sceneId && matchesSearch(target.label, query)) {
      items.push({
        key: `t:${target.id}`,
        label: target.label,
        hint: target.kind === 'chapter' ? 'Capítulo' : 'Cena',
        target: { view: 'manuscript', sceneId: target.sceneId }
      })
    }
  }
  for (const character of data.characters) {
    const names = [character.name, ...character.aliases]
    if (names.some((name) => matchesSearch(name, query))) {
      items.push({
        key: `c:${character.id}`,
        label: characterName(character),
        hint: 'Personagem',
        target: { view: 'characters', characterId: character.id }
      })
    }
  }
  for (const place of data.places) {
    if (matchesSearch(place.name, query)) {
      items.push({ key: `p:${place.id}`, label: placeName(place), hint: 'Lugar', target: { view: 'places', placeId: place.id } })
    }
  }
  for (const event of data.events) {
    if (matchesSearch(event.title, query)) {
      items.push({
        key: `e:${event.id}`,
        label: eventTitle(event),
        hint: `Evento · ${yearText(event.year, data.yearWord)}`,
        target: { view: 'timeline', eventId: event.id }
      })
    }
  }
  for (const note of data.notes) {
    if (matchesSearch(note.body, query)) {
      const line = withoutSeparators(note.body).trim().split('\n')[0] ?? ''
      items.push({ key: `n:${note.id}`, label: line.length > 80 ? `${line.slice(0, 79)}…` : line, hint: 'Nota', target: { view: 'notes' } })
    }
  }
  return items.slice(0, MAX_NAMES)
}

/** Os trechos do texto achados pelo main: "Cap. 3 · Cena 2" à direita. */
export function textItems(hits: TextHit[], query: string): JumpItem[] {
  return hits.map((hit) => ({
    key: `x:${hit.sceneId}:${hit.paragraph}`,
    label: hit.snippet,
    hint: hit.sceneNumber ? `Cap. ${hit.chapterNumber} · Cena ${hit.sceneNumber}` : `Cap. ${hit.chapterNumber}`,
    isText: true,
    target: { view: 'manuscript', sceneId: hit.sceneId, findText: query.trim(), findParagraph: hit.paragraph }
  }))
}
