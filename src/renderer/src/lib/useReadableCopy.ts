import { useState } from 'react'
import { useToast } from '../components/Toast'

// "Salvar uma cópia para ler…" (CL3): o mesmo nos dois lugares em que aparece, o
// cartão do backup (todos os livros) e a Visão geral (só aquele livro).
// O processo principal pergunta a pasta (janela do Windows), salva os livros em PDF e
// .txt numa pasta nova com a data, e aqui sai o aviso com o botão "Abrir a pasta".

export interface ReadableCopy {
  /** Enquanto a janela está aberta e a cópia está sendo feita. */
  saving: boolean
  /** null = todos os livros; o nome da pasta do livro = só ele. */
  save(folderName: string | null): Promise<void>
}

export function useReadableCopy(): ReadableCopy {
  const showToast = useToast()
  const [saving, setSaving] = useState(false)

  async function save(folderName: string | null) {
    setSaving(true)
    try {
      const result = await window.inkbound.saveReadableCopy(folderName)
      switch (result.status) {
        case 'saved': {
          const { failed } = result.report
          const leftOut = failed.length > 0 ? ` Ficou de fora: ${failed.join(', ')}.` : ''
          showToast(`Cópia para ler salva.${leftOut}`, {
            action: { label: 'Abrir a pasta', onClick: () => void window.inkbound.openReadableCopyFolder() }
          })
          break
        }
        case 'cancelled':
          break // fechou a janela sem escolher: nada a dizer
        case 'invalid':
          showToast(result.message, { tone: 'error' })
          break
        case 'failed':
          showToast(`A cópia para ler não foi salva. ${result.message}`, { tone: 'error' })
          break
      }
    } finally {
      setSaving(false)
    }
  }

  return { saving, save }
}
