import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateBookResult } from '../../shared/book'
import type { RichTextDoc } from '../../shared/rich-text'
import { BOOK_FILE_NAME } from '../storage/book-file'
import { removeTempDir } from '../test-helpers'
import { backupReminder, findBackupReminder, latestWritingAt, type BackupReminderInput } from './backup-reminder'
import { addSeed, openSeedStory, saveSeedStoryText } from './library-data-service'
import { createBook, moveBookToShelf, withBook } from './library-service'
import { addChapter, saveSceneText } from './manuscript-service'

// Datas no relógio do computador (como o app usa): domingo, 13 de dezembro de 2026, às 10h.
const now = new Date(2026, 11, 13, 10)
const daysAgo = (days: number, hour = 10) => new Date(2026, 11, 13 - days, hour).toISOString()

function input(changes: Partial<BackupReminderInput>): BackupReminderInput {
  return { lastBackupAt: daysAgo(9), dismissedOn: null, now, lastWritingAt: () => daysAgo(2), ...changes }
}

describe('quando o Início lembra do backup', () => {
  it('backup de 7 dias ou mais e texto escrito depois dele: lembra, com os dias', () => {
    expect(backupReminder(input({}))).toEqual({ daysSince: 9 })
    expect(backupReminder(input({ lastBackupAt: daysAgo(7), lastWritingAt: () => daysAgo(7, 11) }))).toEqual({
      daysSince: 7
    })
  })

  it('backup de menos de 7 dias: não lembra (e nem abre os livros)', () => {
    const lastWritingAt = vi.fn(() => daysAgo(0))
    expect(backupReminder(input({ lastBackupAt: daysAgo(6), lastWritingAt }))).toBeNull()
    expect(backupReminder(input({ lastBackupAt: daysAgo(0), lastWritingAt }))).toBeNull()
    expect(lastWritingAt).not.toHaveBeenCalled()
  })

  it('nada escrito depois do backup: não lembra, por mais velho que ele seja', () => {
    expect(backupReminder(input({ lastBackupAt: daysAgo(30), lastWritingAt: () => daysAgo(31) }))).toBeNull()
    expect(backupReminder(input({ lastBackupAt: daysAgo(30), lastWritingAt: () => daysAgo(30) }))).toBeNull() // a mesma hora
    expect(backupReminder(input({ lastBackupAt: daysAgo(30), lastWritingAt: () => null }))).toBeNull()
    // Escreveu no dia do backup, mas antes dele: o backup já levou.
    expect(backupReminder(input({ lastBackupAt: daysAgo(8, 22), lastWritingAt: () => daysAgo(8, 21) }))).toBeNull()
  })

  it('nunca houve backup: lembra sempre, sem abrir os livros', () => {
    const lastWritingAt = vi.fn(() => null)
    expect(backupReminder(input({ lastBackupAt: null, lastWritingAt }))).toEqual({ daysSince: null })
    expect(lastWritingAt).not.toHaveBeenCalled()
    // Uma data que não dá para ler conta como nenhum backup.
    expect(backupReminder(input({ lastBackupAt: 'ontem' }))).toEqual({ daysSince: null })
  })

  it('"Agora não" esconde só até o dia seguinte', () => {
    expect(backupReminder(input({ dismissedOn: '2026-12-13' }))).toBeNull()
    expect(backupReminder(input({ lastBackupAt: null, dismissedOn: '2026-12-13' }))).toBeNull()
    expect(backupReminder(input({ dismissedOn: '2026-12-12' }))).toEqual({ daysSince: 9 })
  })

  it('conta dias de calendário, não blocos de 24 h', () => {
    // Domingo, 6 de dezembro, às 23h; visto no domingo seguinte à 1h: há 7 dias.
    const late = new Date(2026, 11, 6, 23).toISOString()
    const early = new Date(2026, 11, 13, 1)
    expect(backupReminder(input({ lastBackupAt: late, now: early, lastWritingAt: () => daysAgo(1) }))).toEqual({
      daysSince: 7
    })
  })
})

describe('quando ela escreveu por último (na biblioteca de verdade)', () => {
  let libraryDir: string

  beforeEach(() => {
    libraryDir = join(mkdtempSync(join(tmpdir(), 'inkbound-teste-')), 'Livros')
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await removeTempDir(join(libraryDir, '..'))
  })

  function book(title: string): string {
    const result: CreateBookResult = createBook(libraryDir, {
      title,
      author: '',
      genre: '',
      languages: ['pt-BR'],
      coverColor: 'green'
    })
    if (result.status !== 'created') throw new Error('o livro de teste não foi criado')
    return result.folderName
  }

  const doc = (text: string): RichTextDoc =>
    ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] }) as RichTextDoc

  function write(folderName: string, at: string): void {
    withBook(libraryDir, folderName, (db) => {
      const { sceneId } = addChapter(db, null)
      saveSceneText(db, sceneId, 'pt-BR', doc('Era uma vez.'), new Date(at))
    })
  }

  it('sem livros e sem contos: null', () => {
    expect(latestWritingAt(libraryDir)).toBeNull()
    book('Livro vazio') // um livro novo, sem texto, também não conta
    expect(latestWritingAt(libraryDir)).toBeNull()
  })

  it('o texto mais recente de todos os livros, os Arquivados também', () => {
    write(book('O Último Dragão'), daysAgo(5))
    const archived = book('Moonfall')
    write(archived, daysAgo(1))
    moveBookToShelf(libraryDir, archived, 'archived')
    expect(latestWritingAt(libraryDir)).toBe(daysAgo(1))
  })

  it('os contos do quadro contam', () => {
    write(book('O Último Dragão'), daysAgo(5))
    const seed = addSeed(libraryDir, { title: '', premise: 'A carta.', size: 'short', pull: 2, moods: [], fragmentIds: [] })
    openSeedStory(libraryDir, seed.id, new Date(daysAgo(4)))
    saveSeedStoryText(libraryDir, seed.id, doc('A primeira carta chegou.'), new Date(daysAgo(3)))
    expect(latestWritingAt(libraryDir)).toBe(daysAgo(3))
  })

  it('um livro que não abre fica de fora, sem impedir os outros', () => {
    write(book('O Último Dragão'), daysAgo(5))
    mkdirSync(join(libraryDir, 'Estragado'))
    writeFileSync(join(libraryDir, 'Estragado', BOOK_FILE_NAME), 'isto não é um banco de dados')
    expect(latestWritingAt(libraryDir)).toBe(daysAgo(5))
  })

  it('o lembrete com os livros de verdade', () => {
    write(book('O Último Dragão'), daysAgo(2))
    const settings = { lastBackupAt: daysAgo(9), backupReminderDismissedOn: null }
    expect(findBackupReminder(libraryDir, settings, now)).toEqual({ daysSince: 9 })
    expect(findBackupReminder(libraryDir, { ...settings, lastBackupAt: daysAgo(1) }, now)).toBeNull()
  })

  it('um problema ao ler a biblioteca não impede o Início: o lembrete só não aparece', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const notAFolder = join(libraryDir, '..', 'arquivo.txt')
    writeFileSync(notAFolder, 'não é uma pasta')
    const settings = { lastBackupAt: daysAgo(30), backupReminderDismissedOn: null }
    expect(findBackupReminder(notAFolder, settings, now)).toBeNull()
    expect(warn).toHaveBeenCalled()
  })
})
