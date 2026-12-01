import { characterName, type BookCharacter } from '../../../../shared/characters'
import { NOTE_LINK_KINDS, type Note, type NoteLinkKind } from '../../../../shared/notes'
import { placeName, type Place } from '../../../../shared/places'
import { eventTitle, type TimelineEvent } from '../../../../shared/timeline'
import { chapterLabel, type ChapterOption } from '../timeline/timeline'

// As ligações das notas na tela (N2): o que pode ser ligado, as etiquetas do cartão e os
// filtros. Funções puras: recebem tudo já carregado.

/** Algo que pode ser ligado a uma nota: um capítulo, um personagem, um evento ou um lugar. */
export interface LinkItem {
  kind: NoteLinkKind
  id: string
  /** "Capítulo 2", "Luna", "Fundação de Arken", "Arken". */
  label: string
  /** O tipo, como aparece no "Ligar a…": "Capítulo", "Personagem", "Evento", "Lugar". */
  kindLabel: string
  /** Para "Capítulo 2 · O Começo" no "Ligar a…" (busca pelo título também). */
  searchLabel: string
}

export const KIND_LABELS: Record<NoteLinkKind, string> = {
  chapterIds: 'Capítulo',
  characterIds: 'Personagem',
  eventIds: 'Evento',
  placeIds: 'Lugar'
}

/** Tudo o que pode ser ligado, na ordem: capítulos, personagens, eventos, lugares. */
export function linkItems(data: {
  chapters: ChapterOption[]
  characters: BookCharacter[]
  events: TimelineEvent[]
  places: Place[]
}): LinkItem[] {
  const item = (kind: NoteLinkKind, id: string, label: string, searchLabel = label): LinkItem => ({
    kind,
    id,
    label,
    kindLabel: KIND_LABELS[kind],
    searchLabel
  })
  return [
    ...data.chapters.map((chapter) => item('chapterIds', chapter.id, chapterLabel(chapter), chapterLabel(chapter, true))),
    ...data.characters.map((character) => item('characterIds', character.id, characterName(character))),
    ...data.events.map((event) => item('eventIds', event.id, eventTitle(event))),
    ...data.places.map((place) => item('placeIds', place.id, placeName(place)))
  ]
}

/** As ligações de uma nota que a tela conhece, na ordem: capítulos, personagens, eventos, lugares. */
export function linksOf(note: Note, items: LinkItem[]): LinkItem[] {
  return NOTE_LINK_KINDS.flatMap((kind) =>
    note[kind].flatMap((id) => items.find((item) => item.kind === kind && item.id === id) ?? [])
  )
}

/** Os filtros do topo: um tipo de ligação, ou "Sem ligação". Sem filtro = todas. */
export type NoteFilter = NoteLinkKind | 'unlinked'

export const FILTERS: { filter: NoteFilter; label: string }[] = [
  { filter: 'chapterIds', label: 'Capítulos' },
  { filter: 'characterIds', label: 'Personagens' },
  { filter: 'eventIds', label: 'Eventos' },
  { filter: 'placeIds', label: 'Lugares' },
  { filter: 'unlinked', label: 'Sem ligação' }
]

/**
 * As notas de um filtro: as que têm pelo menos uma ligação daquele tipo, ou (Sem
 * ligação) as que não têm nenhuma. Só contam as ligações que a tela conhece.
 */
export function filterNotes(notes: Note[], filter: NoteFilter | undefined, items: LinkItem[]): Note[] {
  if (!filter) return notes
  return notes.filter((note) => {
    const links = linksOf(note, items)
    return filter === 'unlinked' ? links.length === 0 : links.some((link) => link.kind === filter)
  })
}
