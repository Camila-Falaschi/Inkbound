// Achar nomes de personagens num texto, usado pelos dois lados: o main conta as
// aparições (appearances.ts) e a tela sublinha os nomes no manuscrito (P3b).
// Regra (decisão dela): palavra inteira e escrita igual, com as mesmas maiúsculas e
// acentos — "Lu" não conta em "Luz", e "Rosa" não conta a flor "rosa".

/** Um nome (ou apelido) a procurar e de quem ele é. */
export interface NameEntry {
  name: string
  id: string
}

/** Procura vários nomes de uma vez e diz de quem é cada nome achado. */
export interface NameMatcher {
  /** Com a flag "g": serve para matchAll. */
  pattern: RegExp
  /** De quem é o trecho achado (undefined se não é de ninguém). */
  idOf(found: string): string | undefined
}

/** O nome como é comparado: espaços seguidos viram um só, sem os das pontas. */
export function normalizeName(name: string): string {
  return name.replace(/\s+/g, ' ').trim()
}

/**
 * O que procurar: os nomes como palavras inteiras, escritos igual. Um nome com espaço
 * ("a cartógrafa") aceita qualquer espaço ou quebra de linha no meio. null = sem nome.
 * flags: "u" para test; "gu" para matchAll.
 */
export function namePattern(names: string[], flags: 'u' | 'gu' = 'u'): RegExp | null {
  const clean = [...new Set(names.map(normalizeName).filter((name) => name !== ''))]
  if (clean.length === 0) return null
  // Os mais compridos primeiro: "Lu Andrade" antes de "Lu".
  clean.sort((a, b) => b.length - a.length)
  const escaped = clean.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'))
  // Antes e depois do nome não pode haver letra nem número (\p{L}, \p{N}: de qualquer língua).
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${escaped.join('|')})(?![\\p{L}\\p{N}])`, flags)
}

/**
 * Um procurador para vários personagens. Se dois tiverem o mesmo nome, vale o primeiro
 * da lista (quem chama põe na ordem que quiser: principais primeiro, por exemplo).
 */
export function nameMatcher(entries: NameEntry[]): NameMatcher | null {
  const owner = new Map<string, string>()
  for (const entry of entries) {
    const name = normalizeName(entry.name)
    if (name !== '' && !owner.has(name)) owner.set(name, entry.id)
  }
  const pattern = namePattern([...owner.keys()], 'gu')
  if (!pattern) return null
  return { pattern, idOf: (found) => owner.get(normalizeName(found)) }
}
