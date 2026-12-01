import { StructureError } from './manuscript-service'

// Conferências dos textos que chegam das telas pelo IPC (como "unknown"), usadas pelos
// personagens e pela linha do tempo. Um valor que não é texto vira texto vazio.

/** Limite de uma linha (nome, título, papel...). */
export const MAX_LINE = 300

/** Uma linha: sem quebras (viram espaço) e sem os espaços das pontas. */
export function oneLine(value: unknown, what: string, max = MAX_LINE): string {
  return freeText(typeof value === 'string' ? value.replace(/\s*\n\s*/g, ' ') : value, what, max)
}

/** Texto livre (notas): sem os espaços das pontas; trim 'end' tira só os do fim. */
export function freeText(value: unknown, what: string, max: number, trim: 'both' | 'end' = 'both'): string {
  const raw = typeof value === 'string' ? value : ''
  const trimmed = trim === 'both' ? raw.trim() : raw.trimEnd()
  if (Array.from(trimmed).length > max) throw new StructureError(`${what} passou do tamanho máximo (${max} letras).`)
  return trimmed
}

/** Uma lista de ids: só textos, sem repetir, até um limite que nenhuma tela de verdade alcança. */
export function idList(value: unknown): string[] {
  const ids = Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string' && id !== '') : []
  return [...new Set(ids)].slice(0, 500)
}

/** Um identificador: texto não vazio. */
export function asRecordId(value: unknown, what: string): string {
  if (typeof value !== 'string' || value === '') throw new StructureError(`Pedido inválido: ${what} sem identificador.`)
  return value
}
