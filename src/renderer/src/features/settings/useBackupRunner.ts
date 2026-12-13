import { useEffect, useState } from 'react'
import type { BackupStatus } from '../../../../shared/backup'
import { useToast } from '../../components/Toast'
import { formatBytes, plural } from '../../lib/format'

// Fazer o backup, usado pela tela Backup e pelo lembrete do Início (AJ13): o mesmo
// caminho nos dois lugares. Na primeira vez, pede para escolher a pasta (no HD externo).
// O que acontece com o HD desligado fica com quem usa: a tela Backup abre um aviso; o
// Início mostra uma linha no próprio cartão.

interface BackupRunnerOptions {
  /** Chamado depois de um backup que deu certo (o aviso "Backup concluído" já apareceu). */
  onDone?: () => void
}

export function useBackupRunner({ onDone }: BackupRunnerOptions = {}) {
  const showToast = useToast()
  const [status, setStatus] = useState<BackupStatus | null>(null)
  const [running, setRunning] = useState(false)
  // Mensagem de "pasta inacessível" (HD desligado); null = nenhum problema.
  const [unavailable, setUnavailable] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    void window.inkbound.getBackupStatus().then((result) => {
      if (current) setStatus(result)
    })
    return () => {
      current = false
    }
  }, [])

  /** Abre a janela do Windows para escolher a pasta. Devolve true se uma pasta válida foi escolhida. */
  async function chooseFolder(): Promise<boolean> {
    const result = await window.inkbound.chooseBackupFolder()
    if (result.status === 'cancelled') return false
    if (result.status === 'invalid') {
      showToast(result.message, { tone: 'error' })
      return false
    }
    setStatus(result.backup)
    if (result.backup.sameDiskAsLibrary) {
      showToast('Atenção: essa pasta fica no mesmo disco dos livros.', { tone: 'error' })
    }
    return true
  }

  async function runBackup() {
    setRunning(true)
    setUnavailable(null)
    let result = await window.inkbound.runBackup()
    if (result.status === 'no-folder') {
      // Ainda sem pasta: escolhe agora e faz o backup em seguida.
      setRunning(false)
      if (!(await chooseFolder())) return
      setRunning(true)
      result = await window.inkbound.runBackup()
    }
    setRunning(false)

    switch (result.status) {
      case 'done': {
        setStatus(await window.inkbound.getBackupStatus())
        const { books, bytes, copiedAsIs, markdownFailed, readableFailed } = result.report
        const damaged = copiedAsIs.length > 0 ? ` (${copiedAsIs.length} danificado copiado como estava)` : ''
        const noMarkdown = markdownFailed.length > 0 ? ` Sem a cópia em Markdown: ${markdownFailed.join(', ')}.` : ''
        const noReadable = readableFailed.length > 0 ? ` Sem a cópia para ler: ${readableFailed.join(', ')}.` : ''
        showToast(
          `Backup concluído — ${books} ${plural(books, 'livro', 'livros')}, ${formatBytes(bytes)}${damaged}.${noMarkdown}${noReadable}`
        )
        onDone?.()
        break
      }
      case 'no-folder':
        // Só se a pasta escolhida agora sumiu antes do backup: pede de novo.
        await chooseFolder()
        break
      case 'unavailable':
        setUnavailable(result.message)
        break
      case 'failed':
        showToast(`O backup não foi feito. ${result.message}`, { tone: 'error' })
        break
    }
  }

  return { status, running, unavailable, clearUnavailable: () => setUnavailable(null), chooseFolder, runBackup }
}
