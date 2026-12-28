import { searchKey } from './search'

// A Guild (ajuste 43): os nomes que ela coleciona para os personagens, usada pelos dois lados.
//
// Um nome pode ter variações ("Zain / Zayn") e várias origens, cada uma com o próprio
// significado e link: "Hana" é felicidade em árabe e flor em japonês.
// "Já usado" não fica guardado: o main compara com os personagens dos livros a cada leitura.

/** Uma origem de um nome. origin vazia = significado ou link ainda sem origem. */
export interface NameOrigin {
  origin: string
  meaning: string
  /** O endereço do dicionário de nomes onde ela achou o significado. */
  link: string
}

/** O que a tela manda para guardar um nome. */
export interface GuildNameInput {
  name: string
  variations: string[]
  origins: NameOrigin[]
  note: string
}

/** Um personagem que já tem o nome. */
export interface NameUse {
  folderName: string
  bookTitle: string
  characterId: string
  characterName: string
}

export interface GuildName extends GuildNameInput {
  id: string
  /** O número do registro (nunca é reaproveitado). */
  number: number
  uses: NameUse[]
}

/** As bandeiras que ela escolheu: a origem (originKey) → o código ("jp", "simbolo-lua"). */
export type GuildFlags = Record<string, string>

/** As cores da flâmula no alto das folhas. A primeira é a de quem ainda não escolheu. */
export const PENNANT_COLORS = ['marfim', 'vinho', 'ameixa', 'petroleo', 'azul-noite'] as const
export type PennantColor = (typeof PENNANT_COLORS)[number]

/** As cores escolhidas, pela originKey da folha ("" = Sem origem; "*" = todas as outras). */
export type GuildPennants = Record<string, PennantColor>
export const ALL_SHEETS = '*'

export function isPennantColor(value: unknown): value is PennantColor {
  return PENNANT_COLORS.some((color) => color === value)
}

/** A cor da flâmula de uma folha: a dela, ou a de todas, ou marfim. */
export function pennantOf(origin: string, chosen: GuildPennants): PennantColor {
  return chosen[originKey(origin)] ?? chosen[ALL_SHEETS] ?? PENNANT_COLORS[0]
}

export type GuildResult =
  | { status: 'ok'; names: GuildName[]; flags: GuildFlags; pennants: GuildPennants }
  | { status: 'failed'; message: string }

/**
 * Resposta ao guardar nomes. added: quantos são novos; merged: quantos já existiam (e as
 * origens novas foram juntadas a eles). ids: os nomes, na ordem em que foram mandados.
 */
export type AddGuildNamesResult =
  | { status: 'ok'; added: number; merged: number; ids: string[] }
  | { status: 'failed'; message: string }

export type ChangeGuildResult = { status: 'ok' } | { status: 'failed'; message: string }

export type TrashGuildNameResult = { status: 'trashed'; deletedAt: string } | { status: 'failed'; message: string }

/** A origem para comparar: "Árabe" e "arabe" são a mesma. */
export function originKey(origin: string): string {
  return searchKey(origin.replace(/\s+/g, ' ').trim())
}

/** O nome e as variações numa linha: "Zain / Zayn". */
export function fullName(name: { name: string; variations: readonly string[] }): string {
  return [name.name, ...name.variations].join(' / ')
}

/** "Zain / Zayn" → ["Zain", "Zayn"], sem vazios nem repetidos. */
export function splitNames(text: string): string[] {
  const seen = new Set<string>()
  return text
    .split('/')
    .map((piece) => piece.replace(/\s+/g, ' ').trim())
    .filter((piece) => {
      if (piece === '' || seen.has(piece)) return false
      seen.add(piece)
      return true
    })
}

/** O nome da lista que é o mesmo que algum destes (sem contar acentos e maiúsculas), ou null. */
export function findSameName<T extends { name: string; variations: readonly string[] }>(
  list: readonly T[],
  forms: readonly string[]
): T | null {
  const wanted = new Set(forms.map(originKey))
  return list.find((item) => [item.name, ...item.variations].some((form) => wanted.has(originKey(form)))) ?? null
}

/** Junta as origens que chegaram às que o nome já tem, sem perder nada do que ela escreveu. */
export function mergeOrigins(current: readonly NameOrigin[], incoming: readonly NameOrigin[]): NameOrigin[] {
  const result = current.map((origin) => ({ ...origin }))
  const fits = (mine: string, theirs: string) => mine === '' || theirs === '' || mine === theirs
  for (const next of incoming) {
    const same = result.find(
      (item) =>
        originKey(item.origin) === originKey(next.origin) && fits(item.meaning, next.meaning) && fits(item.link, next.link)
    )
    // Mesma origem com outro significado: fica como mais uma, para ela decidir.
    if (!same) {
      result.push({ ...next })
      continue
    }
    same.meaning ||= next.meaning
    same.link ||= next.link
  }
  return result
}

/** O nome está neste texto, como palavra inteira? "Hana" está em "Hana Souza", não em "Hanako". */
export function containsName(text: string, name: string): boolean {
  const words = (value: string) => ` ${searchKey(value).split(/[^\p{L}\p{N}'’-]+/u).filter(Boolean).join(' ')} `
  const wanted = words(name)
  return wanted.trim() !== '' && words(text).includes(wanted)
}

/** Uma linha de uma lista colada. detail: o que vem depois do traço ("noite"). */
export interface PastedName {
  names: string[]
  detail: string
}

/**
 * Lê uma lista colada, um nome por linha: "- Layla / Laila - noite". Tira os marcadores e
 * pula as linhas vazias e os títulos ("Nomes árabes:").
 */
export function parseNameList(text: string): PastedName[] {
  const result: PastedName[] = []
  for (const raw of text.split('\n')) {
    const line = raw.replace(/^\s*(?:[-–—•*·]|\d+[.)])\s*/, '').trim()
    if (line === '' || line.endsWith(':')) continue
    // O traço que separa tem espaço dos dois lados ("Jean-Luc" é um nome só); os dois-pontos, depois.
    const cut = /\s+[-–—]\s+|\s*[:=]\s+/.exec(line)
    const names = splitNames(cut ? line.slice(0, cut.index) : line)
    if (names.length === 0) continue
    result.push({ names, detail: cut ? line.slice(cut.index + cut[0].length).trim() : '' })
  }
  return result
}
