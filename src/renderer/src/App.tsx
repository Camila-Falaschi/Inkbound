import { useEffect, useState } from 'react'
import type { Diagnostics, SqliteCheck } from '../../shared/api'

// TEMPORÁRIO (passo 1): tela de diagnóstico. Será substituída pela biblioteca de livros.
export function App() {
  const [diagnostics, setDiagnostics] = useState<Diagnostics | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.inkbound
      .getDiagnostics()
      .then(setDiagnostics)
      .catch((err: unknown) => setError(String(err)))
  }, [])

  return (
    <main style={{ fontFamily: 'Georgia, serif', padding: 48, color: '#2A2622' }}>
      <h1 style={{ fontWeight: 500 }}>Inkbound</h1>
      <p style={{ fontStyle: 'italic', color: '#6B6359' }}>Diagnóstico desta máquina</p>

      {error && <p style={{ color: '#A8402F' }}>Erro: {error}</p>}
      {!diagnostics && !error && <p>Verificando…</p>}

      {diagnostics && (
        <ul style={{ fontFamily: 'Segoe UI, sans-serif', lineHeight: 1.8 }}>
          <li>
            Electron {diagnostics.versions.electron} · Chromium {diagnostics.versions.chrome} · Node{' '}
            {diagnostics.versions.node}
          </li>
          <CheckItem label="node:sqlite" check={diagnostics.sqlite} />
        </ul>
      )}
    </main>
  )
}

function CheckItem({ label, check }: { label: string; check: SqliteCheck }) {
  return (
    <li style={{ color: check.ok ? '#3F7A4C' : '#A8402F' }}>
      {check.ok ? '✓' : '✗'} {label}: {check.detail}
    </li>
  )
}
