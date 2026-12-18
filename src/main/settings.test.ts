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
    const settings = {
      theme: 'dark',
      accent: 'clay',
      backupDir: 'E:\\Backups Inkbound',
      lastBackupAt: '2026-10-03T19:45:00.000Z',
      readableCopyDir: 'E:\\Cópias para ler',
      fragmentOfTheDay: { date: '2026-10-08', fragmentId: 'f1' },
      questOfTheDay: { date: '2026-10-08', seedId: 's1' },
      backupReminderDismissedOn: '2026-12-13',
      authorName: 'Camila'
    } as const
    saveSettings(file, settings)
    expect(loadSettings(file)).toEqual(settings)
  })

  it('um settings.json antigo (só com o tema) ganha os campos novos com o padrão', () => {
    writeFileSync(file, '{ "theme": "dark" }', 'utf8')
    expect(loadSettings(file)).toEqual({
      theme: 'dark',
      accent: 'navy',
      backupDir: null,
      lastBackupAt: null,
      readableCopyDir: null,
      fragmentOfTheDay: null,
      questOfTheDay: null,
      backupReminderDismissedOn: null,
      authorName: ''
    })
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
    expect(parseSettings({ theme: 'roxo', accent: 'roxo', backupDir: 'E:\\Backups' })).toEqual({
      theme: 'light',
      accent: 'navy',
      backupDir: 'E:\\Backups',
      lastBackupAt: null,
      readableCopyDir: null,
      fragmentOfTheDay: null,
      questOfTheDay: null,
      backupReminderDismissedOn: null,
      authorName: ''
    })
    expect(parseSettings({ theme: 'dark', accent: 'violet', backupDir: 42, lastBackupAt: '' })).toEqual({
      theme: 'dark',
      accent: 'violet',
      backupDir: null,
      lastBackupAt: null,
      readableCopyDir: null,
      fragmentOfTheDay: null,
      questOfTheDay: null,
      backupReminderDismissedOn: null,
      authorName: ''
    })
  })

  it('as cores de destaque de antes do design de dezembro viram a nova mais parecida', () => {
    expect(parseSettings({ accent: 'green' }).accent).toBe('navy') // a padrão antiga vira a padrão nova
    expect(parseSettings({ accent: 'blue' }).accent).toBe('navy')
    expect(parseSettings({ accent: 'ochre' }).accent).toBe('clay')
    expect(parseSettings({ accent: 'clay' }).accent).toBe('clay')
    expect(parseSettings({ accent: 'teal' }).accent).toBe('teal')
    expect(parseSettings({ accent: 'toString' }).accent).toBe('navy') // nome de função não vale
  })

  it('fragmento do dia: só com data "AAAA-MM-DD" e id', () => {
    const valid = { date: '2026-10-08', fragmentId: 'f1' }
    expect(parseSettings({ fragmentOfTheDay: valid }).fragmentOfTheDay).toEqual(valid)
    expect(parseSettings({ fragmentOfTheDay: { date: 'ontem', fragmentId: 'f1' } }).fragmentOfTheDay).toBeNull()
    expect(parseSettings({ fragmentOfTheDay: { date: '2026-10-08' } }).fragmentOfTheDay).toBeNull()
    expect(parseSettings({ fragmentOfTheDay: 'f1' }).fragmentOfTheDay).toBeNull()
    // A quest do dia segue a mesma regra, com o id da quest.
    expect(parseSettings({ questOfTheDay: { date: '2026-10-08', seedId: 's1' } }).questOfTheDay).toEqual({
      date: '2026-10-08',
      seedId: 's1'
    })
    expect(parseSettings({ questOfTheDay: { date: '2026-10-08', fragmentId: 's1' } }).questOfTheDay).toBeNull()
  })

  it('o "Agora não" do lembrete de backup: só um dia "AAAA-MM-DD"', () => {
    expect(parseSettings({ backupReminderDismissedOn: '2026-12-13' }).backupReminderDismissedOn).toBe('2026-12-13')
    expect(parseSettings({ backupReminderDismissedOn: 'hoje' }).backupReminderDismissedOn).toBeNull()
    expect(parseSettings({ backupReminderDismissedOn: '2026-12-13T10:00:00Z' }).backupReminderDismissedOn).toBeNull()
    expect(parseSettings({ backupReminderDismissedOn: 20261213 }).backupReminderDismissedOn).toBeNull()
  })

  it('o nome do autor: sem espaços nas pontas, até 200 letras; outra coisa vira vazio', () => {
    expect(parseSettings({ authorName: '  Camila  ' }).authorName).toBe('Camila')
    expect(parseSettings({ authorName: 42 }).authorName).toBe('')
    expect(parseSettings({}).authorName).toBe('')
    expect(parseSettings({ authorName: 'a'.repeat(250) }).authorName).toHaveLength(200)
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
