import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { launchLogLine, LAUNCH_MESSAGES, noteLaunch, trimLaunchLog } from './launch-log'
import { removeTempDir } from './test-helpers'

let dir: string
let logPath: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  logPath = join(dir, 'aberturas.log')
})

afterEach(async () => {
  vi.restoreAllMocks()
  await removeTempDir(dir)
})

const at = (minute: number): Date => new Date(2026, 11, 13, 1, minute, 5)

describe('registro das aberturas', () => {
  it('a linha tem a data e a hora deste computador, o processo e a frase', () => {
    expect(launchLogLine(LAUNCH_MESSAGES.stayed, 1234, at(2))).toBe('2026-12-13 01:02:05  processo 1234  abriu e ficou')
  })

  it('cria o arquivo e acrescenta as linhas na ordem, uma por linha do Windows', () => {
    noteLaunch(logPath, LAUNCH_MESSAGES.stayed, 1234, at(1))
    noteLaunch(logPath, LAUNCH_MESSAGES.passedOn, 5678, at(2))
    noteLaunch(logPath, LAUNCH_MESSAGES.closed, 1234, at(3))
    expect(readFileSync(logPath, 'utf8')).toBe(
      '2026-12-13 01:01:05  processo 1234  abriu e ficou\r\n' +
        '2026-12-13 01:02:05  processo 5678  abriu, mas o Inkbound já estava aberto: passou a vez e fechou\r\n' +
        '2026-12-13 01:03:05  processo 1234  fechou\r\n'
    )
  })

  it('cria a pasta, se ela ainda não existe', () => {
    const nested = join(dir, 'Inkbound', 'aberturas.log')
    noteLaunch(nested, LAUNCH_MESSAGES.stayed, 1, at(1))
    expect(existsSync(nested)).toBe(true)
  })

  it('se não der para anotar, só avisa no console e o app segue', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    // Uma pasta no lugar do arquivo: não dá para acrescentar nela.
    expect(() => noteLaunch(dir, LAUNCH_MESSAGES.stayed)).not.toThrow()
    expect(warn).toHaveBeenCalledOnce()
  })

  it('ao encurtar, fica só com as últimas linhas', () => {
    for (let minute = 0; minute < 5; minute++) noteLaunch(logPath, `linha ${minute}`, 1, at(minute))
    trimLaunchLog(logPath, 2)
    expect(readFileSync(logPath, 'utf8')).toBe(
      '2026-12-13 01:03:05  processo 1  linha 3\r\n' + '2026-12-13 01:04:05  processo 1  linha 4\r\n'
    )
  })

  it('com poucas linhas, encurtar não mexe no arquivo', () => {
    writeFileSync(logPath, 'a\r\nb\r\n', 'utf8')
    trimLaunchLog(logPath, 2)
    expect(readFileSync(logPath, 'utf8')).toBe('a\r\nb\r\n')
  })

  it('sem o arquivo, encurtar não faz nada', () => {
    expect(() => trimLaunchLog(logPath)).not.toThrow()
    expect(existsSync(logPath)).toBe(false)
  })
})
