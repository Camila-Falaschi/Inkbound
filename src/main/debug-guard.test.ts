import { describe, expect, it } from 'vitest'
import { debugLaunchMessage, refuseDebugLaunch, type DebugGuardDeps } from './debug-guard'

const EXE = 'D:\\Inkbound\\App\\Inkbound.exe'

/** Finge o Electron e o Node, anotando o que a guarda chamou e em que ordem. */
function fakeDeps(options: {
  isPackaged?: boolean
  args?: string[]
  switches?: string[]
  inspectorUrl?: string
}): { deps: DebugGuardDeps; calls: string[] } {
  const calls: string[] = []
  let inspectorUrl = options.inspectorUrl
  const deps: DebugGuardDeps = {
    isPackaged: options.isPackaged ?? true,
    argv: [EXE, ...(options.args ?? [])],
    hasSwitch: (name) => (options.switches ?? []).includes(name),
    inspectorUrl: () => inspectorUrl,
    closeInspector: () => {
      calls.push('closeInspector')
      inspectorUrl = undefined
    },
    showErrorBox: (title, content) => calls.push(`showErrorBox ${title}: ${content}`),
    exit: (code) => calls.push(`exit ${code}`)
  }
  return { deps, calls }
}

describe('refuseDebugLaunch', () => {
  it('versão instalada aberta pelo atalho: abre normalmente', () => {
    const { deps, calls } = fakeDeps({})
    expect(refuseDebugLaunch(deps)).toBe(false)
    expect(calls).toEqual([])
  })

  it('um arquivo ou opção comum na linha de comando não conta', () => {
    const { deps, calls } = fakeDeps({ args: ['D:\\Inkbound\\Livros\\notas.txt', '--lang=pt-BR'] })
    expect(refuseDebugLaunch(deps)).toBe(false)
    expect(calls).toEqual([])
  })

  it('em desenvolvimento não faz nada, nem com a porta de depuração', () => {
    const { deps, calls } = fakeDeps({
      isPackaged: false,
      args: ['--inspect=9229'],
      switches: ['remote-debugging-port'],
      inspectorUrl: 'ws://127.0.0.1:9229/x'
    })
    expect(refuseDebugLaunch(deps)).toBe(false)
    expect(calls).toEqual([])
  })

  it.each([
    ['--inspect', '--inspect'],
    ['--inspect-brk=9229', '--inspect-brk'],
    ['--inspect-port=0', '--inspect-port'],
    ['--inspect-wait', '--inspect-wait'],
    ['--debug-port=5858', '--debug-port'],
    ['--INSPECT', '--inspect']
  ])('opção do Node %s: avisa e fecha', (arg, reason) => {
    const { deps, calls } = fakeDeps({ args: [arg] })
    expect(refuseDebugLaunch(deps)).toBe(true)
    expect(calls).toEqual([`showErrorBox Inkbound: ${debugLaunchMessage(reason)}`, 'exit 1'])
  })

  it.each(['remote-debugging-port', 'remote-debugging-pipe'])(
    'opção do Chromium --%s (em qualquer grafia que ele aceite): avisa e fecha',
    (name) => {
      const { deps, calls } = fakeDeps({ switches: [name] })
      expect(refuseDebugLaunch(deps)).toBe(true)
      expect(calls).toEqual([`showErrorBox Inkbound: ${debugLaunchMessage(`--${name}`)}`, 'exit 1'])
    }
  )

  it('depurador do Node ligado: desliga ANTES do aviso e depois fecha', () => {
    const { deps, calls } = fakeDeps({ args: ['--inspect'], inspectorUrl: 'ws://127.0.0.1:9229/x' })
    expect(refuseDebugLaunch(deps)).toBe(true)
    expect(calls).toEqual([
      'closeInspector',
      `showErrorBox Inkbound: ${debugLaunchMessage('--inspect')}`,
      'exit 1'
    ])
  })

  it('depurador do Node ligado sem opção na linha de comando: também fecha', () => {
    const { deps, calls } = fakeDeps({ inspectorUrl: 'ws://127.0.0.1:9229/x' })
    expect(refuseDebugLaunch(deps)).toBe(true)
    expect(calls).toEqual([
      'closeInspector',
      `showErrorBox Inkbound: ${debugLaunchMessage('depurador do Node ligado')}`,
      'exit 1'
    ])
  })

  it('o aviso diz qual opção veio e como abrir', () => {
    expect(debugLaunchMessage('--inspect')).toBe(
      'O Inkbound não abriu porque foi chamado com uma opção de depuração (--inspect).\n\n' +
        'Abra o Inkbound pelo atalho do menu Iniciar.'
    )
  })
})
