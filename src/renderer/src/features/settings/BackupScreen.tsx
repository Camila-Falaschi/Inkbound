import { useEffect, useState } from 'react'
import type { BackupStatus } from '../../../../shared/backup'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { useToast } from '../../components/Toast'
import { formatBytes, formatRelativeDateTime, plural } from '../../lib/format'
import { useReadableCopy } from '../../lib/useReadableCopy'
import styles from './Settings.module.css'

// Tela "Backup", aberta pelo cadeado do trilho (V3). Tem o que antes ficava no cartão
// "Só neste computador" da sidebar da biblioteca (design: Backup.dc.html; o aviso "Backup
// didn't run" vem de States.dc.html): onde ficam os livros, o backup manual e a cópia para ler.
// Na primeira vez, "Fazer backup agora" pede para escolher a pasta (no HD externo).
// "Salvar uma cópia para ler…" salva todos os livros em PDF e .txt numa pasta que ela escolhe (CL3).
export function BackupScreen() {
  const showToast = useToast()
  const readableCopy = useReadableCopy()
  const [libraryLocation, setLibraryLocation] = useState<string | null>(null)
  const [status, setStatus] = useState<BackupStatus | null>(null)
  const [running, setRunning] = useState(false)
  // Mensagem do aviso "HD desconectado"; null = aviso fechado.
  const [unavailable, setUnavailable] = useState<string | null>(null)

  useEffect(() => {
    void window.inkbound.getLibraryLocation().then(setLibraryLocation)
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

  return (
    <div className={styles.screen}>
      <div className={styles.heading}>
        <h1 className={styles.pageTitle}>Backup</h1>
        <p className={styles.tagline}>
          Um backup é uma cópia completa dos seus livros — manuscrito, os dois idiomas, notas, imagens e
          histórico — guardada num disco que você escolhe.
        </p>
      </div>

      <section aria-labelledby="backup-local" className={styles.section}>
        <h2 id="backup-local" className={styles.title}>
          Só neste computador
        </h2>
        <div className={styles.row}>
          <span className={styles.label}>Pasta dos livros</span>
          {libraryLocation && <span className={styles.path}>{libraryLocation}</span>}
        </div>
      </section>

      {status && (
        <section aria-labelledby="backup-manual" className={styles.section}>
          <h2 id="backup-manual" className={styles.title}>
            Backup
          </h2>
          <div className={styles.row}>
            <span className={styles.label}>Último backup</span>
            <span className={styles.path}>
              {status.lastBackupAt ? formatRelativeDateTime(status.lastBackupAt) : 'Nenhum backup ainda.'}
            </span>
          </div>
          <div className={styles.row}>
            <span className={styles.label}>Pasta de backup</span>
            {status.backupDir ? (
              <>
                <span className={styles.path}>{status.backupDir}</span>
                <button type="button" className={styles.textButton} onClick={() => void chooseFolder()}>
                  Trocar
                </button>
              </>
            ) : (
              <span className={styles.hint}>Você escolhe no primeiro backup.</span>
            )}
          </div>
          {status.sameDiskAsLibrary && (
            <p className={styles.warning}>A pasta de backup está no mesmo disco dos livros.</p>
          )}
          <div className={styles.actions}>
            <Button onClick={() => void runBackup()} disabled={running}>
              {running ? 'Fazendo backup…' : 'Fazer backup agora'}
            </Button>
          </div>
        </section>
      )}

      <section aria-labelledby="backup-copia" className={styles.section}>
        <h2 id="backup-copia" className={styles.title}>
          Cópia para ler
        </h2>
        <p className={styles.hint}>
          Todos os livros em PDF e em texto, numa pasta que você escolhe, para abrir sem o Inkbound.
        </p>
        <div className={styles.actions}>
          <Button variant="secondary" onClick={() => void readableCopy.save(null)} disabled={readableCopy.saving}>
            {readableCopy.saving ? 'Salvando a cópia…' : 'Salvar uma cópia para ler…'}
          </Button>
        </div>
      </section>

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
    </div>
  )
}
