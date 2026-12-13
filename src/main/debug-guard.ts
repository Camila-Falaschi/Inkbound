// Guarda na abertura: na versão instalada, o Inkbound não abre se for chamado com
// uma opção de depuração. Essas opções abrem uma "porta" por onde outro programa
// poderia ler a tela e os livros abertos, ou mandar o app fazer coisas.
//
// Antes, quem fazia isso eram os "fuses" do Electron (gravados dentro do .exe). Como
// mexer no .exe faz o Smart App Control do Windows bloquear o app, os fuses saíram e
// esta guarda faz a parte que importa, de dentro do código:
// - --inspect, --inspect-brk, --inspect-port, --debug-port...: o depurador do Node,
//   que dá acesso ao processo principal (o que lê e grava os livros);
// - --remote-debugging-port e --remote-debugging-pipe: o depurador do Chromium, que
//   dá acesso às telas.
// O NODE_OPTIONS não precisa de guarda: na versão instalada, o próprio Electron o
// ignora (conferido em 2026-12-13 com uma cópia do Electron de outro nome).
//
// Em desenvolvimento ("npm run dev") a guarda não faz nada: lá a porta de depuração
// é usada de propósito para conferir as telas.

/** Opções do Chromium que abrem a depuração das telas. */
const CHROMIUM_DEBUG_SWITCHES = ['remote-debugging-port', 'remote-debugging-pipe'] as const

/**
 * O que a guarda precisa do Electron e do Node. Vem de fora (o index.ts passa os de
 * verdade) para os testes conseguirem fingir cada situação.
 */
export interface DebugGuardDeps {
  /** true na versão instalada; false no "npm run dev". */
  isPackaged: boolean
  /** A linha de comando com que o app foi aberto (o primeiro item é o próprio .exe). */
  argv: readonly string[]
  /** Pergunta ao Chromium se ele recebeu uma opção (ele entende --x, -x e /x). */
  hasSwitch: (name: string) => boolean
  /** O endereço do depurador do Node, se ele estiver ligado. */
  inspectorUrl: () => string | undefined
  /** Desliga o depurador do Node. */
  closeInspector: () => void
  /** Mostra uma janelinha de erro do Windows e espera o OK. */
  showErrorBox: (title: string, content: string) => void
  /** Fecha o app na hora. */
  exit: (code: number) => void
}

/**
 * Diz qual opção de depuração veio na abertura (por exemplo "--inspect"), ou null se
 * não veio nenhuma.
 */
export function debugLaunchReason(
  deps: Pick<DebugGuardDeps, 'argv' | 'hasSwitch' | 'inspectorUrl'>
): string | null {
  // O Node só aceita as opções dele começando com "--" (o .exe fica de fora).
  for (const arg of deps.argv.slice(1)) {
    const name = (arg.split('=', 1)[0] ?? '').toLowerCase()
    if (name.startsWith('--inspect') || name.startsWith('--debug')) return name
  }
  for (const name of CHROMIUM_DEBUG_SWITCHES) {
    if (deps.hasSwitch(name)) return `--${name}`
  }
  // Por garantia: o depurador do Node ligado de outro jeito.
  if (deps.inspectorUrl() !== undefined) return 'depurador do Node ligado'
  return null
}

/** O texto da janelinha que aparece quando a guarda fecha o app. */
export function debugLaunchMessage(reason: string): string {
  return (
    `O Inkbound não abriu porque foi chamado com uma opção de depuração (${reason}).\n\n` +
    'Abra o Inkbound pelo atalho do menu Iniciar.'
  )
}

/**
 * Na versão instalada, se veio uma opção de depuração: desliga o depurador do Node,
 * avisa e fecha o app. Devolve true quando fechou (aí o index.ts não faz mais nada).
 * Precisa rodar antes de tudo: antes de ler as configurações e os livros.
 */
export function refuseDebugLaunch(deps: DebugGuardDeps): boolean {
  if (!deps.isPackaged) return false
  const reason = debugLaunchReason(deps)
  if (reason === null) return false
  // O depurador do Node já abre a porta antes do nosso código rodar: desliga antes do
  // aviso, para ninguém entrar por ela enquanto a janelinha espera o OK.
  if (deps.inspectorUrl() !== undefined) deps.closeInspector()
  deps.showErrorBox('Inkbound', debugLaunchMessage(reason))
  deps.exit(1)
  return true
}
