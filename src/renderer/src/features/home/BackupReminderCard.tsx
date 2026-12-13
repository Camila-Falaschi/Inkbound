import type { BackupReminder } from '../../../../shared/home'
import { Button } from '../../components/Button'
import { LockIcon } from '../../components/icons'
import { useBackupRunner } from '../settings/useBackupRunner'
import { backupReminderText, backupUnavailableText } from './home'
import styles from './HomeScreen.module.css'

// O lembrete de backup do Início (AJ13), abaixo do "Continuar escrevendo". Quando ele
// aparece é decidido no processo principal (backup-reminder.ts). "Fazer backup agora"
// faz o backup ali mesmo, pelo mesmo caminho da tela Backup; "Agora não" esconde até
// o dia seguinte. Com o HD desligado, o cartão fica e diz qual disco ligar.

interface BackupReminderCardProps {
  reminder: BackupReminder
  /** Esconde o cartão (depois do backup ou do "Agora não"). */
  onClose: () => void
}

export function BackupReminderCard({ reminder, onClose }: BackupReminderCardProps) {
  const backup = useBackupRunner({ onDone: onClose })

  function later() {
    // Guardar o dia pode falhar sem problema: o pior é o lembrete voltar na próxima vez.
    void window.inkbound.dismissBackupReminder().catch(() => undefined)
    onClose()
  }

  return (
    <section className={styles.reminder} aria-labelledby="home-backup">
      <span className={styles.reminderIcon}>
        <LockIcon size={22} />
      </span>
      <div className={styles.reminderText}>
        <span id="home-backup" className={styles.reminderLabel}>
          Backup
        </span>
        <span className={styles.reminderMessage}>{backupReminderText(reminder.daysSince)}</span>
        {backup.unavailable && (
          <span className={styles.reminderProblem} role="alert">
            {backupUnavailableText(backup.status?.backupDir ?? null)}
          </span>
        )}
      </div>
      <div className={styles.reminderActions}>
        <Button onClick={() => void backup.runBackup()} disabled={backup.running}>
          {backup.running ? 'Fazendo backup…' : 'Fazer backup agora'}
        </Button>
        <button type="button" className={styles.reminderLater} onClick={later} disabled={backup.running}>
          Agora não
        </button>
      </div>
    </section>
  )
}
