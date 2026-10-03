import { DatabaseSync } from 'node:sqlite'

// Abre (ou cria, se não existir) um arquivo SQLite já com as configurações
// que protegem os dados. Toda conexão do app passa por aqui.
export function openDatabase(filePath: string): DatabaseSync {
  const db = new DatabaseSync(filePath)
  try {
    // WAL ("write-ahead log"): cada alteração é escrita primeiro num arquivo
    // separado (livro.inkbound-wal) e só depois incorporada ao banco. Se o app
    // ou o computador cair no meio de um salvamento, o banco continua íntegro.
    db.exec('PRAGMA journal_mode = WAL')

    // FULL: o SQLite só considera uma transação concluída depois que o disco
    // confirma a gravação. É um pouco mais lento, mas o que aparece como
    // "salvo" sobrevive até a uma queda de energia.
    db.exec('PRAGMA synchronous = FULL')

    // Chaves estrangeiras: no SQLite puro elas vêm DESLIGADAS, e aí "cena
    // pertence a capítulo" vira só uma sugestão. Ligadas, o banco recusa uma
    // cena apontando para um capítulo que não existe. O node:sqlite já as liga
    // por padrão; a linha fica explícita para não depender desse detalhe.
    db.exec('PRAGMA foreign_keys = ON')
  } catch (error) {
    db.close()
    throw error
  }
  return db
}

// Executa várias operações como uma só: ou todas são gravadas, ou nenhuma.
// Se algo falhar no meio (erro, exceção), tudo o que foi feito é desfeito.
export function transaction<T>(db: DatabaseSync, work: () => T): T {
  if (db.isTransaction) {
    // O SQLite não tem transação dentro de transação; melhor falhar alto
    // do que gravar pela metade sem perceber.
    throw new Error('Transação aninhada: abra a transação só no nível de fora.')
  }

  // IMMEDIATE reserva o direito de escrita já no começo, em vez de descobrir
  // no meio do caminho que outra conexão está escrevendo.
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}
