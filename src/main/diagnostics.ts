// TEMPORÁRIO (passo 1): confirma que o SQLite embutido no Electron funciona
// nesta máquina. Será removido quando a tela de diagnóstico sair.
import type { Diagnostics, SqliteCheck } from '../shared/api'

export async function collectDiagnostics(): Promise<Diagnostics> {
  return {
    versions: {
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node
    },
    sqlite: await checkSqlite()
  }
}

async function checkSqlite(): Promise<SqliteCheck> {
  try {
    const { DatabaseSync } = await import('node:sqlite')
    const db = new DatabaseSync(':memory:')
    const row = db.prepare('SELECT sqlite_version() AS version').get() as { version: string }
    db.close()
    return { ok: true, detail: `SQLite ${row.version}` }
  } catch (error) {
    return { ok: false, detail: String(error) }
  }
}
