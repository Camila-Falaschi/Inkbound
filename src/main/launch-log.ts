import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

// Registro das aberturas (ajuste AJ1, 2026-12-13). Cada vez que o Inkbound abre ou
// fecha, uma linha vai para "aberturas.log", na pasta de configurações do app
// (%APPDATA%\Inkbound; no app de teste, %APPDATA%\Inkbound-dev). Serve para descobrir,
// da próxima vez que "o app abrir mais de uma vez", o que aconteceu de verdade:
//
//   2026-12-13 01:23:45  processo 1234  abriu e ficou
//   2026-12-13 01:23:46  processo 5678  abriu, mas o Inkbound já estava aberto: passou a vez e fechou
//   2026-12-13 01:23:46  processo 1234  outra abertura chegou: trouxe a janela para frente
//   2026-12-13 02:10:00  processo 1234  fechou
//
// Um "abriu e ficou" sem o "fechou" do mesmo processo antes do próximo "abriu e ficou"
// quer dizer que aquele processo foi encerrado no meio (por outro clique, pelo Windows
// ou por um erro). Nada dos livros vai para o registro.
//
// Anotar nunca pode atrapalhar o app: se der erro, só avisa no console.

export const LAUNCH_LOG_NAME = 'aberturas.log'
/** Quantas linhas guardar. As mais antigas saem quando o app fecha. */
export const KEEP_LAUNCH_LINES = 200

/** As frases do registro, num lugar só. */
export const LAUNCH_MESSAGES = {
  stayed: 'abriu e ficou',
  passedOn: 'abriu, mas o Inkbound já estava aberto: passou a vez e fechou',
  focused: 'outra abertura chegou: trouxe a janela para frente',
  beforeWindow: 'outra abertura chegou antes da janela existir',
  closed: 'fechou'
} as const

/** Uma linha do registro: data e hora deste computador, o número do processo e a frase. */
export function launchLogLine(message: string, pid: number, now: Date): string {
  return `${localTimestamp(now)}  processo ${pid}  ${message}`
}

/** Acrescenta uma linha no fim do registro (cria o arquivo, se ainda não existe). */
export function noteLaunch(logPath: string, message: string, pid = process.pid, now = new Date()): void {
  try {
    mkdirSync(dirname(logPath), { recursive: true })
    // Só acrescenta no fim: duas aberturas ao mesmo tempo não apagam a linha uma da outra.
    appendFileSync(logPath, `${launchLogLine(message, pid, now)}\r\n`, 'utf8')
  } catch (error) {
    console.warn('[inkbound] não deu para anotar a abertura:', error)
  }
}

/** Deixa só as últimas linhas do registro (chamado quando o app fecha). */
export function trimLaunchLog(logPath: string, keep = KEEP_LAUNCH_LINES): void {
  try {
    if (!existsSync(logPath)) return
    const lines = readFileSync(logPath, 'utf8')
      .split(/\r?\n/)
      .filter((line) => line !== '')
    if (lines.length <= keep) return
    writeFileSync(logPath, `${lines.slice(-keep).join('\r\n')}\r\n`, 'utf8')
  } catch (error) {
    console.warn('[inkbound] não deu para encurtar o registro das aberturas:', error)
  }
}

// "2026-12-13 01:23:45", no horário deste computador.
function localTimestamp(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  )
}
