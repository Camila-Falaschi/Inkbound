// Pequenas escolhas da tela que o app lembra entre uma abertura e outra (D4): a sidebar
// recolhida, "Alinhar parágrafos" no lado a lado. Ficam no armazenamento local da janela
// (localStorage), que o Electron guarda na pasta do app neste computador. São só jeitos
// de ver a tela: se não der para ler ou gravar, vale o padrão, sem aviso.

export function readFlag(key: string, fallback: boolean): boolean {
  try {
    const value = window.localStorage.getItem(`inkbound.${key}`)
    return value === null ? fallback : value === 'true'
  } catch {
    return fallback
  }
}

export function writeFlag(key: string, value: boolean): void {
  try {
    window.localStorage.setItem(`inkbound.${key}`, String(value))
  } catch {
    // Sem armazenamento: a escolha vale só até fechar o app.
  }
}
