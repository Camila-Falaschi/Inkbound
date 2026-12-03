import { existsSync } from 'node:fs'
import { request } from 'node:http'
import { join } from 'node:path'
import type { Language } from '../../shared/book'
import { GRAMMAR_LANGUAGE, type GrammarIssue } from '../../shared/grammar'

// Conversar com a LanguageTool (etapa G1): onde ela fica, como pedir uma revisão e como
// ler a resposta. Sem Electron aqui, para dar para testar com o Vitest; quem liga e
// desliga o processo é o grammar-server.ts.

/** Os arquivos do corretor, dentro da pasta dele (D:\Inkbound\Corretor). */
export interface CheckerPaths {
  dir: string
  java: string
  languageToolDir: string
  serverJar: string
}

/**
 * A pasta do corretor fica ao lado da biblioteca (D:\Inkbound\Livros → D:\Inkbound\Corretor),
 * e serve ao app de verdade e ao de teste.
 */
export function checkerPaths(dir: string): CheckerPaths {
  const languageToolDir = join(dir, 'languagetool')
  return {
    dir,
    java: join(dir, 'java', 'bin', 'java.exe'),
    languageToolDir,
    serverJar: join(languageToolDir, 'languagetool-server.jar')
  }
}

export function isCheckerInstalled(paths: CheckerPaths): boolean {
  return existsSync(paths.java) && existsSync(paths.serverJar)
}

/**
 * Os argumentos do Java para ligar o servidor da LanguageTool numa porta. Sem "--public",
 * ela só aceita conexões do próprio computador (127.0.0.1). Até 1 GB de memória.
 */
export function serverArgs(paths: CheckerPaths, port: number): string[] {
  return ['-Xmx1g', '-cp', paths.serverJar, 'org.languagetool.server.HTTPServer', '--port', String(port)]
}

/**
 * O corpo do pedido de revisão (formulário). No inglês, a LanguageTool fica sabendo que a
 * língua materna é o português e avisa dos falsos cognatos ("pretend", "actually").
 */
export function checkForm(text: string, language: Language): string {
  const form = new URLSearchParams({ text, language: GRAMMAR_LANGUAGE[language] })
  if (language !== 'pt-BR') form.set('motherTongue', 'pt-BR')
  return form.toString()
}

const MAX_REPLACEMENTS = 5

/** A resposta da LanguageTool, só com o que o app usa (ela manda muito mais). */
interface LanguageToolMatch {
  offset?: unknown
  length?: unknown
  message?: unknown
  replacements?: { value?: unknown }[]
  rule?: { id?: unknown; issueType?: unknown }
}

/** Lê a resposta da LanguageTool. Um item estranho é pulado, sem derrubar os outros. */
export function toIssues(response: unknown, textLength: number): GrammarIssue[] {
  const matches = (response as { matches?: unknown } | null)?.matches
  if (!Array.isArray(matches)) throw new Error('A resposta do corretor veio num formato inesperado.')
  const issues: GrammarIssue[] = []
  for (const match of matches as LanguageToolMatch[]) {
    const { offset, length, message } = match
    if (typeof offset !== 'number' || typeof length !== 'number' || typeof message !== 'string') continue
    if (offset < 0 || length <= 0 || offset + length > textLength) continue
    const replacements = (match.replacements ?? [])
      .map((replacement) => replacement.value)
      .filter((value): value is string => typeof value === 'string')
      .slice(0, MAX_REPLACEMENTS)
    issues.push({
      offset,
      length,
      // "misspelling" é a palavra desconhecida; o resto (gramática, pontuação, estilo) vai junto.
      kind: match.rule?.issueType === 'misspelling' ? 'spelling' : 'grammar',
      message,
      replacements,
      ruleId: typeof match.rule?.id === 'string' ? match.rule.id : ''
    })
  }
  return issues
}

/** Uma requisição HTTP para a LanguageTool, sempre em 127.0.0.1. Devolve o JSON da resposta. */
export function askLanguageTool(port: number, path: string, body?: string, timeoutMs = 30_000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: '127.0.0.1',
        port,
        path,
        method: body === undefined ? 'GET' : 'POST',
        headers: body === undefined ? {} : { 'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8' },
        timeout: timeoutMs
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8')
          if (res.statusCode !== 200) {
            reject(new Error(`O corretor respondeu com erro (${res.statusCode}): ${text.slice(0, 200)}`))
            return
          }
          try {
            resolve(JSON.parse(text))
          } catch {
            reject(new Error('A resposta do corretor não pôde ser lida.'))
          }
        })
      }
    )
    req.on('timeout', () => req.destroy(new Error('O corretor demorou demais para responder.')))
    req.on('error', reject)
    if (body !== undefined) req.write(body, 'utf8')
    req.end()
  })
}
