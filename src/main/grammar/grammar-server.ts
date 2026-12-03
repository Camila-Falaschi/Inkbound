import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import type { Language } from '../../shared/book'
import { LANGUAGES } from '../../shared/book'
import { MAX_GRAMMAR_TEXT, type GrammarCheckResult, type GrammarStatus } from '../../shared/grammar'
import { askLanguageTool, checkForm, isCheckerInstalled, serverArgs, toIssues, type CheckerPaths } from './language-tool'

// O processo da LanguageTool (etapa G1). Ela só é ligada quando a primeira revisão chega
// (ocupa perto de 1 GB de memória) e é desligada quando o app fecha. Se ela cair ou não
// ligar, a próxima revisão tenta de novo.

/** O processo ligado, do jeito que esta classe precisa dele. */
export interface RunningServer {
  /** Desliga. */
  kill(): void
  /** Avisa quando o processo terminar (desligado, ou caiu sozinho). */
  onExit(listener: () => void): void
}

/** O que muda entre o app e os testes: ligar o processo, achar uma porta, perguntar. */
export interface ServerDeps {
  installed(): boolean
  freePort(): Promise<number>
  launch(port: number): RunningServer
  ask(port: number, path: string, body?: string): Promise<unknown>
  /** Espera um pouco entre as tentativas de falar com ela enquanto liga. */
  pause(ms: number): Promise<void>
}

/** Quanto tempo esperar a LanguageTool ficar pronta (normalmente, poucos segundos). */
const START_TIMEOUT_MS = 90_000
const POLL_MS = 300

export class GrammarServer {
  private server: RunningServer | null = null
  private port = 0
  private starting: Promise<number> | null = null
  private failure: string | undefined

  constructor(
    private readonly dir: string,
    private readonly deps: ServerDeps
  ) {}

  status(): GrammarStatus {
    if (!this.deps.installed()) return { state: 'not-installed', dir: this.dir }
    if (this.starting) return { state: 'starting', dir: this.dir }
    if (this.server) return { state: 'ready', dir: this.dir }
    if (this.failure) return { state: 'failed', dir: this.dir, message: this.failure }
    return { state: 'stopped', dir: this.dir }
  }

  /** Revisa um texto num idioma do livro. Liga a LanguageTool antes, se preciso. */
  async check(text: unknown, language: unknown): Promise<GrammarCheckResult> {
    if (typeof text !== 'string' || text.length > MAX_GRAMMAR_TEXT) {
      return { status: 'failed', message: 'Pedido inválido: texto ausente ou grande demais.' }
    }
    if (!LANGUAGES.includes(language as Language)) return { status: 'failed', message: 'Pedido inválido: idioma desconhecido.' }
    if (!this.deps.installed()) return { status: 'not-installed' }
    if (text.trim() === '') return { status: 'ok', issues: [] }
    try {
      const port = await this.start()
      const response = await this.deps.ask(port, '/v2/check', checkForm(text, language as Language))
      return { status: 'ok', issues: toIssues(response, text.length) }
    } catch (error) {
      return { status: 'failed', message: error instanceof Error ? error.message : String(error) }
    }
  }

  /** Desliga (ao fechar o app). */
  stop(): void {
    this.server?.kill()
    this.server = null
  }

  /** A porta da LanguageTool ligada. Vários pedidos ao mesmo tempo esperam a mesma ligação. */
  private start(): Promise<number> {
    if (this.server && !this.starting) return Promise.resolve(this.port)
    this.starting ??= this.launchAndWait().finally(() => {
      this.starting = null
    })
    return this.starting
  }

  private async launchAndWait(): Promise<number> {
    this.failure = undefined
    const port = await this.deps.freePort()
    const server = this.deps.launch(port)
    let exited = false
    server.onExit(() => {
      exited = true
      if (this.server === server) this.server = null
    })
    this.server = server
    this.port = port

    const deadline = Date.now() + START_TIMEOUT_MS
    while (Date.now() < deadline) {
      if (exited) break
      try {
        await this.deps.ask(port, '/v2/languages')
        return port
      } catch {
        await this.deps.pause(POLL_MS)
      }
    }
    server.kill()
    if (this.server === server) this.server = null
    this.failure = exited ? 'O corretor fechou sozinho ao ligar.' : 'O corretor demorou demais para ligar.'
    throw new Error(this.failure)
  }
}

/** As peças de verdade: o Java da pasta do corretor, numa porta livre de 127.0.0.1. */
export function realServerDeps(paths: CheckerPaths): ServerDeps {
  return {
    installed: () => isCheckerInstalled(paths),
    freePort,
    launch(port) {
      // Caminho e argumentos fixos (nada vem da tela); sem janela de console.
      const child = spawn(paths.java, serverArgs(paths, port), {
        cwd: paths.languageToolDir,
        stdio: 'ignore',
        windowsHide: true
      })
      child.on('error', (error) => console.error('[inkbound] corretor:', error))
      return {
        kill: () => {
          if (child.exitCode === null) child.kill()
        },
        onExit: (listener) => {
          child.once('exit', listener)
          child.once('error', listener)
        }
      }
    },
    ask: (port, path, body) => askLanguageTool(port, path, body),
    pause: (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  }
}

/** Uma porta livre em 127.0.0.1 (o sistema escolhe). */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address()
      const port = typeof address === 'object' && address ? address.port : 0
      probe.close(() => (port ? resolve(port) : reject(new Error('Nenhuma porta livre para o corretor.'))))
    })
  })
}
