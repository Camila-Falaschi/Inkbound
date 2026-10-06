import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, loadSettings, parseSettings, saveSettings } from './settings'
import { removeTempDir } from './test-helpers'

let dir: string
let file: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'inkbound-teste-'))
  file = join(dir, 'settings.json')
  // O aviso de arquivo ilegível é esperado em um dos testes; não polui a saída.
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(async () => {
  vi.restoreAllMocks()
  await removeTempDir(dir)
})

describe('loadSettings', () => {
  it('sem arquivo, usa os padrões (primeira vez que o app abre)', () => {
    expect(loadSettings(file)).toEqual(DEFAULT_SETTINGS)
  })

  it('lê de volta o que foi salvo', () => {
    const settings = { theme: 'dark', backupDir: 'E:\\Backups Inkbound', lastBackupAt: '2026-10-03T19:45:00.000Z' } as const
    saveSettings(file, settings)
    expect(loadSettings(file)).toEqual(settings)
  })

  it('um settings.json antigo (só com o tema) ganha os campos novos com o padrão', () => {
    writeFileSync(file, '{ "theme": "dark" }', 'utf8')
    expect(loadSettings(file)).toEqual({ theme: 'dark', backupDir: null, lastBackupAt: null })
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
    expect(parseSettings({ theme: 'roxo', backupDir: 'E:\\Backups' })).toEqual({
      theme: 'light',
      backupDir: 'E:\\Backups',
      lastBackupAt: null
    })
    expect(parseSettings({ theme: 'dark', backupDir: 42, lastBackupAt: '' })).toEqual({
      theme: 'dark',
      backupDir: null,
      lastBackupAt: null
    })
  })

  it('aceita qualquer formato estranho sem quebrar', () => {
    for (const data of [null, 42, 'texto', [], {}]) {
      expect(parseSettings(data)).toEqual(DEFAULT_SETTINGS)
    }
  })
})

describe('saveSettings', () => {
  it('não deixa arquivo temporário para trás', () => {
    saveSettings(file, { ...DEFAULT_SETTINGS, theme: 'dark' })
    saveSettings(file, DEFAULT_SETTINGS)
    expect(readdirSync(dir)).toEqual(['settings.json'])
  })
})
