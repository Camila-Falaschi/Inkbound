import { useEffect, useState } from 'react'
import type { BackupStatus } from '../../../shared/backup'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useToast } from '../components/Toast'
import { formatBytes, formatRelativeDateTime, plural } from '../lib/format'
import { useReadableCopy } from '../lib/useReadableCopy'
import styles from './Sidebar.module.css'

// Backup manual, dentro do cartão "Só neste computador" da sidebar
// (design: Library.dc.html — "Last backup today, 18:32"; States.dc.html — "Backup didn't run").
// Na primeira vez, "Fazer backup agora" pede para escolher a pasta (no HD externo).
// "Salvar uma cópia para ler…" salva todos os livros em PDF e .txt numa pasta que ela escolhe (CL3).
export function BackupSection() {
  const showToast = useToast()
  const readableCopy = useReadableCopy()
  const [status, setStatus] = useState<BackupStatus | null>(null)
  const [running, setRunning] = useState(false)
  // Mensagem do aviso "HD desconectado"; null = aviso fechado.
  const [unavailable, setUnavailable] = useState<string | null>(null)

  useEffect(() => {
    void window.inkbound.getBackupStatus().then(setStatus)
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
    if (!status?.backupDir && !(await chooseFolder())) return

    setRunning(true)
    setUnavailable(null)
    const result = await window.inkbound.runBackup()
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
        break
      }
      case 'no-folder':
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

  if (!status) return null

  return (
    <>
      <div className={styles.backup}>
        <span className={styles.localText}>
          {status.lastBackupAt
            ? `Último backup: ${formatRelativeDateTime(status.lastBackupAt)}.`
            : 'Nenhum backup ainda.'}
        </span>
        {status.sameDiskAsLibrary && (
          <span className={styles.backupWarning}>A pasta de backup está no mesmo disco dos livros.</span>
        )}
        <button type="button" className={styles.linkButton} onClick={() => void runBackup()} disabled={running}>
          {running ? 'Fazendo backup…' : 'Fazer backup agora'}
        </button>
        <button
          type="button"
          className={styles.linkButton}
          onClick={() => void readableCopy.save(null)}
          disabled={readableCopy.saving}
        >
          {readableCopy.saving ? 'Salvando a cópia…' : 'Salvar uma cópia para ler…'}
        </button>
        {status.backupDir && (
          <span className={styles.localPath}>
            Backups em {status.backupDir} ·{' '}
            <button type="button" className={styles.inlineLink} onClick={() => void chooseFolder()}>
              Trocar
            </button>
          </span>
        )}
      </div>

      <ConfirmDialog
        open={unavailable !== null}
        title="O backup não foi feito"
        secondaryLabel="Escolher outra pasta"
        onSecondary={async () => {
          if (await chooseFolder()) void runBackup()
        }}
        confirmLabel="Tentar de novo"
        busyLabel="Fazendo backup…"
        busy={running}
        confirmVariant="primary"
        onConfirm={() => void runBackup()}
        onClose={() => setUnavailable(null)}
      >
        {unavailable} Seu trabalho continua salvo neste computador — nada foi perdido.
      </ConfirmDialog>
    </>
  )
}
