import { existsSync, mkdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { StorageError } from '../storage/errors'
import { bookFilePath } from './library-service'

// Lixeira do Inkbound: excluir um livro só move a pasta dele para
// D:\Inkbound\Livros\.lixeira\ — nada é apagado de verdade.
//
// Por que não a Lixeira do Windows? O Electron só sabe MANDAR algo para lá
// (shell.trashItem); não existe como trazer de volta pelo app. Com a nossa
// pasta, "Desfazer" é só mover de volta.
//
// Mover uma pasta dentro do mesmo disco (rename) é instantâneo e acontece por
// inteiro: o livro nunca fica pela metade em lugar nenhum.
// A estante não mostra a lixeira porque ignora pastas que começam com ".".

export const TRASH_DIR_NAME = '.lixeira'

/** Move o livro para a lixeira e devolve o nome que ele ganhou lá (para desfazer). */
export async function moveBookToTrash(libraryDir: string, folderName: unknown, now = new Date()): Promise<string> {
  if (!bookFilePath(libraryDir, folderName)) {
    throw new StorageError('not-found', 'Livro não encontrado na biblioteca.')
  }
  const bookDir = join(libraryDir, folderName as string)
  if (!existsSync(bookDir)) throw new StorageError('not-found', 'Livro não encontrado na biblioteca.')

  const trashDir = join(libraryDir, TRASH_DIR_NAME)
  mkdirSync(trashDir, { recursive: true })

  // Nome na lixeira: data e hora + nome original. Ex.:
  // "2026-10-03T16-45-12-123Z O Último Dragão". A data deixa o nome único e
  // mostra quando foi excluído; o nome original permite restaurar.
  const stamp = now.toISOString().replace(/[:.]/g, '-')
  const trashId = `${stamp} ${folderName as string}`

  await renameWithRetry(bookDir, join(trashDir, trashId))
  return trashId
}

/** Traz um livro de volta da lixeira. Se o nome original estiver ocupado, usa "Nome (2)"... */
export async function restoreBookFromTrash(libraryDir: string, trashId: unknown): Promise<string> {
  // trashId vem da tela: mesma checagem de segurança de um nome de pasta.
  if (!bookFilePath(libraryDir, trashId)) throw new StorageError('not-found', 'Item não encontrado na lixeira.')
  const trashedDir = join(libraryDir, TRASH_DIR_NAME, trashId as string)
  if (!existsSync(trashedDir)) throw new StorageError('not-found', 'Item não encontrado na lixeira.')

  const originalName = originalFolderName(trashId as string)
  for (let attempt = 1; ; attempt++) {
    const folderName = attempt === 1 ? originalName : `${originalName} (${attempt})`
    const target = join(libraryDir, folderName)
    if (existsSync(target)) continue // ex.: um livro novo com o mesmo nome foi criado nesse meio-tempo
    await renameWithRetry(trashedDir, target)
    return folderName
  }
}

// "2026-10-03T16-45-12-123Z O Último Dragão" → "O Último Dragão"
function originalFolderName(trashId: string): string {
  const space = trashId.indexOf(' ')
  return space === -1 ? trashId : trashId.slice(space + 1)
}

// No Windows, antivírus ou o indexador de busca às vezes seguram uma pasta por
// alguns instantes, e mover falha com "EPERM"/"EBUSY". Esperar e tentar de novo resolve.
async function renameWithRetry(from: string, to: string): Promise<void> {
  const attempts = 5
  for (let attempt = 1; ; attempt++) {
    try {
      renameSync(from, to)
      return
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      const transient = code === 'EPERM' || code === 'EBUSY' || code === 'EACCES'
      if (!transient || attempt === attempts) throw error
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
  }
}
