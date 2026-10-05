import { useEffect, useRef, useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { saveOpenText } from './open-text'

// Resposta da tela quando a pessoa fecha a janela (ver src/main/close-guard.ts):
// salva o texto aberto e libera o fechamento. Se não for possível salvar
// (ex.: o HD saiu), pergunta antes de fechar e perder o que foi escrito.
export function CloseGuard() {
  const [saveFailed, setSaveFailed] = useState(false)
  const busy = useRef(false) // clicar no X duas vezes não salva duas vezes ao mesmo tempo

  // "?.": na prévia só das telas (sem Electron), window.inkbound não existe.
  useEffect(
    () =>
      window.inkbound?.onCloseRequested(async () => {
        if (busy.current) return
        busy.current = true
        const saved = await saveOpenText()
        busy.current = false
        if (saved) {
          window.inkbound.answerClose('close')
        } else {
          window.inkbound.answerClose('stay')
          setSaveFailed(true)
        }
      }),
    []
  )

  return (
    <ConfirmDialog
      open={saveFailed}
      title="Não foi possível salvar o texto"
      secondaryLabel="Voltar ao texto"
      onSecondary={() => setSaveFailed(false)}
      confirmLabel="Fechar sem salvar"
      busyLabel="Fechando…"
      busy={false}
      onConfirm={() => window.inkbound.answerClose('close')}
      onClose={() => setSaveFailed(false)}
    >
      Fechar mesmo assim? O que foi escrito desde o último salvamento se perde. Voltando ao texto, dá para
      tentar de novo com Ctrl+S ou copiar o trecho para outro lugar.
    </ConfirmDialog>
  )
}
