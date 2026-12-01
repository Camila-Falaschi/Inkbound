import { comparePlaces, type Place } from '../../../../shared/places'
import { matchesSearch } from '../../lib/search'

// A lista de lugares: a ordem e a busca. Funções puras.

/** Os lugares por nome; com busca, só os que têm o texto no nome ou no tipo (sem maiúsculas nem acentos). */
export function filterPlaces(places: Place[], search: string): Place[] {
  const sorted = [...places].sort(comparePlaces)
  if (search.trim() === '') return sorted
  return sorted.filter((place) => matchesSearch(place.name, search) || matchesSearch(place.kind, search))
}
