import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import {
  ALL_SHEETS,
  containsName,
  findSameName,
  isPennantColor,
  mergeOrigins,
  originKey,
  splitNames,
  type GuildFlags,
  type GuildName,
  type GuildNameInput,
  type GuildPennants,
  type NameOrigin,
  type NameUse
} from '../../shared/guild'
import { webAddress } from '../../shared/links'
import { listCharacterNames } from '../repositories/character-repo'
import {
  clearGuildPennants,
  insertGuildName,
  listGuildFlags,
  listGuildNames,
  listGuildPennants,
  markGuildNameDeleted,
  setGuildFlagRow,
  setGuildPennantRow,
  undeleteGuildName,
  updateGuildName,
  type StoredName
} from '../repositories/guild-repo'
import { transaction } from '../storage/database'
import { LibraryDataError, withLibrary } from './library-data-service'
import { listBooks, withBook } from './library-service'
import { asRecordId, freeText, oneLine } from './text-input'

// Regras da Guild (ajuste 43): os nomes ficam no banco da biblioteca; os livros são só lidos,
// para dizer quais nomes já têm personagem.

// Limites só para impedir um pedido absurdo.
const MAX_NAME = 120
const MAX_TEXT = 5000
const MAX_VARIATIONS = 20
const MAX_ORIGINS = 30
const MAX_NAMES = 2000

const NOT_FOUND = 'Nome não encontrado na Guild (talvez já tenha sido excluído).'

/** Os nomes, com os personagens que já os usam, e as bandeiras e cores escolhidas. */
export function readGuild(libraryDir: string): { names: GuildName[]; flags: GuildFlags; pennants: GuildPennants } {
  const { names, flags, pennants } = withLibrary(libraryDir, (db) => ({
    names: listGuildNames(db),
    flags: listGuildFlags(db),
    pennants: listGuildPennants(db)
  }))
  // Sem nomes, não há o que procurar nos livros.
  const people = names.length > 0 ? allCharacters(libraryDir) : []
  return { names: names.map((name) => ({ ...name, uses: usesOf(name, people) })), flags, pennants }
}

/** Um personagem de um livro, com os outros nomes dele. */
interface Person extends NameUse {
  aliases: string[]
}

// Todos os personagens com nome, de todos os livros (os Arquivados também contam: o nome já foi usado).
function allCharacters(libraryDir: string): Person[] {
  const people: Person[] = []
  for (const entry of listBooks(libraryDir)) {
    if (entry.status !== 'ok') continue
    try {
      for (const { id, name, aliases } of withBook(libraryDir, entry.folderName, listCharacterNames)) {
        people.push({
          folderName: entry.folderName,
          bookTitle: entry.book.title,
          characterId: id,
          characterName: name,
          aliases
        })
      }
    } catch {
      // livro que não abre: a estante já mostra o problema; os outros contam
    }
  }
  return people
}

function usesOf(name: StoredName, people: readonly Person[]): NameUse[] {
  const forms = [name.name, ...name.variations]
  return people
    .filter((person) => [person.characterName, ...person.aliases].some((text) => forms.some((form) => containsName(text, form))))
    .map(({ aliases: _aliases, ...use }) => use)
}

/**
 * Guarda um nome ou uma lista inteira, tudo de uma vez. Um nome que já existe não se repete:
 * as variações, as origens e a observação novas são juntadas a ele.
 */
export function addGuildNames(
  libraryDir: string,
  inputs: unknown,
  now = new Date()
): { added: number; merged: number; ids: string[] } {
  if (!Array.isArray(inputs) || inputs.length === 0) throw new LibraryDataError('Escreva um nome antes de guardar.')
  if (inputs.length > MAX_NAMES) throw new LibraryDataError(`São nomes demais de uma vez (o máximo é ${MAX_NAMES}).`)
  const names = inputs.map(asNameInput)
  return withLibrary(libraryDir, (db) =>
    transaction(db, () => {
      const list = listGuildNames(db)
      const ids: string[] = []
      let added = 0
      for (const input of names) {
        const settled = { ...input, origins: withKnownSpelling(input.origins, list) }
        const same = findSameName(list, [input.name, ...input.variations])
        if (same) {
          mergeInto(same, settled)
          updateGuildName(db, same.id, same, now)
          ids.push(same.id)
          continue
        }
        const id = randomUUID()
        const number = insertGuildName(db, id, settled, now)
        list.push({ id, number, ...settled })
        ids.push(id)
        added++
      }
      return { added, merged: names.length - added, ids }
    })
  )
}

// Junta a um nome o que chegou de novo.
function mergeInto(name: StoredName, input: GuildNameInput): void {
  const known = new Set([name.name, ...name.variations].map(originKey))
  name.variations = [...name.variations, ...[input.name, ...input.variations].filter((form) => !known.has(originKey(form)))]
  name.origins = mergeOrigins(name.origins, input.origins)
  if (input.note !== '' && !name.note.includes(input.note)) name.note = [name.note, input.note].filter(Boolean).join('\n')
}

// "arabe" vira "Árabe" quando essa origem já existe na Guild.
function withKnownSpelling(origins: readonly NameOrigin[], list: readonly StoredName[]): NameOrigin[] {
  const spelling = new Map<string, string>()
  for (const { origin } of list.flatMap((name) => name.origins)) {
    if (!spelling.has(originKey(origin))) spelling.set(originKey(origin), origin)
  }
  return origins.map((item) => ({ ...item, origin: spelling.get(originKey(item.origin)) ?? item.origin }))
}

/** Muda um nome. Não pode ficar igual a outro da Guild. */
export function editGuildName(libraryDir: string, id: unknown, input: unknown, now = new Date()): void {
  const nameId = asRecordId(id, 'nome')
  const next = asNameInput(input)
  withLibrary(libraryDir, (db) =>
    transaction(db, () => {
      const others = listGuildNames(db).filter((name) => name.id !== nameId)
      const same = findSameName(others, [next.name, ...next.variations])
      if (same) throw new LibraryDataError(`“${same.name}” já está na Guild.`)
      const settled = { ...next, origins: withKnownSpelling(next.origins, others) }
      if (!updateGuildName(db, nameId, settled, now)) throw new LibraryDataError(NOT_FOUND)
    })
  )
}

/** Põe um nome na lixeira. Devolve a data da exclusão, que o Desfazer usa. */
export function trashGuildName(libraryDir: string, id: unknown, now = new Date()): string {
  const nameId = asRecordId(id, 'nome')
  const deletedAt = now.toISOString()
  withLibrary(libraryDir, (db) => {
    if (!markGuildNameDeleted(db, nameId, deletedAt)) throw new LibraryDataError(NOT_FOUND)
  })
  return deletedAt
}

export function restoreGuildName(libraryDir: string, id: unknown, deletedAt: unknown): void {
  const nameId = asRecordId(id, 'nome')
  if (typeof deletedAt !== 'string') throw new LibraryDataError('Pedido inválido: exclusão sem data.')
  withLibrary(libraryDir, (db: DatabaseSync) => {
    if (!undeleteGuildName(db, nameId, deletedAt)) throw new LibraryDataError('Este nome não está mais na lixeira.')
  })
}

/** Escolhe a bandeira ou o símbolo de uma origem. null = a que o app sugere. */
export function setGuildFlag(libraryDir: string, origin: unknown, flag: unknown): void {
  const key = originKey(typeof origin === 'string' ? origin : '')
  if (key === '') throw new LibraryDataError('Pedido inválido: bandeira sem origem.')
  if (flag !== null && (typeof flag !== 'string' || !/^[a-z]{2,10}(-[a-z]{2,10})?$/.test(flag))) {
    throw new LibraryDataError('Pedido inválido: bandeira desconhecida.')
  }
  withLibrary(libraryDir, (db) => setGuildFlagRow(db, key, flag))
}

/** Escolhe a cor da flâmula de uma folha ("" = Sem origem). origin null = todas de uma vez. */
export function setGuildPennant(libraryDir: string, origin: unknown, color: unknown): void {
  if (!isPennantColor(color)) throw new LibraryDataError('Pedido inválido: cor desconhecida.')
  if (origin !== null && typeof origin !== 'string') throw new LibraryDataError('Pedido inválido: folha desconhecida.')
  withLibrary(libraryDir, (db) =>
    transaction(db, () => {
      if (origin === null) clearGuildPennants(db)
      setGuildPennantRow(db, origin === null ? ALL_SHEETS : originKey(origin), color)
    })
  )
}

// Confere e arruma o que veio da tela.
function asNameInput(input: unknown): GuildNameInput {
  const raw = asRecord(input)
  const variations = Array.isArray(raw['variations']) ? raw['variations'] : []
  const forms = splitNames([raw['name'], ...variations].map((form) => oneLine(form, 'O nome', MAX_NAME)).join('/'))
  const [name, ...rest] = forms
  if (!name) throw new LibraryDataError('Escreva um nome antes de guardar.')
  const origins = (Array.isArray(raw['origins']) ? raw['origins'] : []).slice(0, MAX_ORIGINS).map(asOrigin)
  return {
    name,
    variations: rest.slice(0, MAX_VARIATIONS),
    origins: origins.filter((item) => item.origin !== '' || item.meaning !== '' || item.link !== ''),
    note: freeText(raw['note'], 'A observação', MAX_TEXT)
  }
}

function asOrigin(input: unknown): NameOrigin {
  const raw = asRecord(input)
  const link = oneLine(raw['link'], 'O link', 2000)
  // Quem copia só "www.site.com/…" ou "site.com/…" também está dando um endereço.
  const address = link === '' ? '' : (webAddress(link) ?? (/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(link) ? webAddress(`https://${link}`) : null))
  if (address === null) throw new LibraryDataError('O link precisa ser o endereço de um site (https://…).')
  return {
    origin: oneLine(raw['origin'], 'A origem', 60).replace(/\s+/g, ' '),
    meaning: freeText(raw['meaning'], 'O significado', MAX_TEXT),
    link: address
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
}
