import { describe, expect, it } from 'vitest'
import { GrammarServer, type RunningServer, type ServerDeps } from './grammar-server'

// Uma LanguageTool de mentira: conta quantas vezes ligou, pode demorar a ficar pronta
// ou cair, e responde as revisões com um problema fixo.
function fakeDeps(options: { installed?: boolean; readyAfter?: number; dies?: boolean } = {}) {
  const state = { launches: 0, kills: 0, exit: null as (() => void) | null, polls: 0 }
  const deps: ServerDeps = {
    installed: () => options.installed ?? true,
    freePort: async () => 9000 + state.launches,
    launch(): RunningServer {
      state.launches++
      state.polls = 0
      return {
        kill: () => {
          state.kills++
          state.exit?.()
        },
        onExit: (listener) => {
          state.exit = listener
        }
      }
    },
    async ask(_port, path) {
      if (path === '/v2/languages') {
        state.polls++
        if (options.dies && state.polls === 2) state.exit?.()
        if (state.polls <= (options.readyAfter ?? 0)) throw new Error('ainda ligando')
        return []
      }
      return { matches: [{ offset: 0, length: 3, message: 'Concordância.', replacements: [], rule: { id: 'R' } }] }
    },
    pause: async () => {}
  }
  return { deps, state }
}

describe('o processo do corretor', () => {
  it('sem o Java ou a LanguageTool na pasta: "não instalado", sem ligar nada', async () => {
    const { deps, state } = fakeDeps({ installed: false })
    const grammar = new GrammarServer('D:\\Inkbound\\Corretor', deps)
    expect(grammar.status()).toEqual({ state: 'not-installed', dir: 'D:\\Inkbound\\Corretor' })
    await expect(grammar.check('Nós vai.', 'pt-BR')).resolves.toEqual({ status: 'not-installed' })
    expect(state.launches).toBe(0)
  })

  it('liga na primeira revisão, uma vez só mesmo com várias ao mesmo tempo, e desliga ao fechar', async () => {
    const { deps, state } = fakeDeps({ readyAfter: 3 })
    const grammar = new GrammarServer('C', deps)
    expect(grammar.status().state).toBe('stopped')
    const [a, b] = await Promise.all([grammar.check('Nós vai.', 'pt-BR'), grammar.check('She dont.', 'en-US')])
    expect(a).toMatchObject({ status: 'ok', issues: [{ offset: 0, length: 3, kind: 'grammar' }] })
    expect(b.status).toBe('ok')
    expect(state.launches).toBe(1)
    expect(grammar.status().state).toBe('ready')
    grammar.stop()
    expect(state.kills).toBe(1)
    expect(grammar.status().state).toBe('stopped')
  })

  it('texto vazio não liga nada; pedido estranho é recusado', async () => {
    const { deps, state } = fakeDeps()
    const grammar = new GrammarServer('C', deps)
    await expect(grammar.check('   ', 'pt-BR')).resolves.toEqual({ status: 'ok', issues: [] })
    await expect(grammar.check('Oi', 'fr-FR')).resolves.toMatchObject({ status: 'failed' })
    await expect(grammar.check(42, 'pt-BR')).resolves.toMatchObject({ status: 'failed' })
    expect(state.launches).toBe(0)
  })

  it('se cair ao ligar: "falhou" com o motivo, e a próxima revisão tenta de novo', async () => {
    const { deps, state } = fakeDeps({ readyAfter: 5, dies: true })
    const grammar = new GrammarServer('C', deps)
    await expect(grammar.check('Nós vai.', 'pt-BR')).resolves.toEqual({ status: 'failed', message: 'O corretor fechou sozinho ao ligar.' })
    expect(grammar.status()).toMatchObject({ state: 'failed', message: 'O corretor fechou sozinho ao ligar.' })
    await grammar.check('Nós vai.', 'pt-BR')
    expect(state.launches).toBe(2)
  })
})
