import { useEffect, useState } from 'react'
import { LockIcon, LogoIcon } from '../components/icons'
import { BackupSection } from './BackupSection'
import { LibraryNav } from './LibraryNav'
import { MoodNav } from './MoodNav'
import styles from './Sidebar.module.css'

// Sidebar das telas da biblioteca (design: Library.dc.html).
export function LibrarySidebar() {
  const [libraryLocation, setLibraryLocation] = useState<string | null>(null)

  useEffect(() => {
    void window.inkbound.getLibraryLocation().then(setLibraryLocation)
  }, [])

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <span className={styles.brandLogo}>
          <LogoIcon size={22} />
        </span>
        <span className={styles.brandName}>Inkbound</span>
      </div>

      <LibraryNav />
      <MoodNav />

      <div className={styles.spacer} />

      <div className={styles.localCard}>
        <span className={styles.localTitle}>
          <LockIcon size={14} />
          Só neste computador
        </span>
        <span className={styles.localText}>Seus livros ficam em uma pasta neste computador:</span>
        {libraryLocation && <span className={styles.localPath}>{libraryLocation}</span>}
        <BackupSection />
      </div>
    </aside>
  )
}
