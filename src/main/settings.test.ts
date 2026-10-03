import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, loadSettings, parseSettings, saveSettings } from './settings'

let dir: string
let file: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  file = join(dir, 'settings.json')
  // O aviso de arquivo ilegível é esperado em um dos testes; não polui a saída.
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  rmSync(dir, { recursive: true, force: true })
})

describe('loadSettings', () => {
  it('sem arquivo, usa os padrões (primeira vez que o app abre)', () => {
    expect(loadSettings(file)).toEqual(DEFAULT_SETTINGS)
  })

  it('lê de volta o que foi salvo', () => {
    saveSettings(file, { theme: 'dark' })
    expect(loadSettings(file)).toEqual({ theme: 'dark' })
  })

  it('arquivo estragado não impede o app de abrir e é guardado ao lado', () => {
    writeFileSync(file, '{ "theme": "dark", ', 'utf8') // JSON cortado no meio

    expect(loadSettings(file)).toEqual(DEFAULT_SETTINGS)
    expect(readFileSync(`${file}.corrompido`, 'utf8')).toBe('{ "theme": "dark", ')
    expect(existsSync(file)).toBe(false)
  })

  it('erro de leitura (ex.: o caminho é uma pasta) também não impede o app de abrir', () => {
    const folder = join(dir, 'pasta')
    mkdirSync(folder)
    expect(loadSettings(folder)).toEqual(DEFAULT_SETTINGS)
  })
})

describe('parseSettings', () => {
  it('valor desconhecido volta ao padrão, sem afetar o resto', () => {
    expect(parseSettings({ theme: 'roxo' })).toEqual({ theme: 'light' })
  })

  it('aceita qualquer formato estranho sem quebrar', () => {
    for (const data of [null, 42, 'texto', [], {}]) {
      expect(parseSettings(data)).toEqual(DEFAULT_SETTINGS)
    }
  })
})

describe('saveSettings', () => {
  it('não deixa arquivo temporário para trás', () => {
    saveSettings(file, { theme: 'dark' })
    saveSettings(file, { theme: 'light' })
    expect(readdirSync(dir)).toEqual(['settings.json'])
  })
})
